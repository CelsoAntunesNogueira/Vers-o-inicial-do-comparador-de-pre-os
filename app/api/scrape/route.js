// app/api/scrape/route.js
import { NextResponse } from 'next/server';
import puppeteer from 'puppeteer-core';
import chrome from 'chrome-aws-lambda';

// --- CONFIGURAÇÃO DOS SCRAPERS PARA CADA LOJA ---
// Cada objeto define como buscar e extrair dados de uma loja específica.
const scrapers = {
    mercadoLivre: {
        name: 'Mercado Livre',
        url: (query) => `https://lista.mercadolivre.com.br/${query.replace(/\s+/g, '-')}`,
        scrape: async (page) => {
            // Espera o card do produto carregar
            await page.waitForSelector('.ui-search-result__wrapper', { timeout: 10000 });
            return page.evaluate(() => {
                const item = document.querySelector('.ui-search-result__wrapper');
                if (!item) return null;
                const title = item.querySelector('h2.ui-search-item__title')?.innerText;
                const priceFraction = item.querySelector('span.andes-money-amount__fraction')?.innerText;
                const priceCents = item.querySelector('span.andes-money-amount__cents')?.innerText;
                const link = item.querySelector('a.ui-search-link')?.href;
                const image = item.querySelector('img.ui-search-result-image__element')?.src;

                const price = priceCents ? `R$ ${priceFraction},${priceCents}` : `R$ ${priceFraction}`;
                return { title, price, link, image };
            });
        },
    },
    magazineLuiza: {
        name: 'Magazine Luiza',
        url: (query) => `https://www.magazineluiza.com.br/busca/${query}`,
        scrape: async (page) => {
            await page.waitForSelector('[data-testid="product-card-container"]', { timeout: 10000 });
            return page.evaluate(() => {
                const item = document.querySelector('[data-testid="product-card-container"]');
                if (!item) return null;
                const title = item.querySelector('h2[data-testid="product-title"]')?.innerText;
                const price = item.querySelector('p[data-testid="price-value"]')?.innerText;
                const link = item.querySelector('a')?.href;
                const image = item.querySelector('img[data-testid="image-stack-first-image"]')?.src;

                return { title, price, link, image };
            });
        },
    },
    amazon: {
        name: 'Amazon',
        url: (query) => `https://www.amazon.com.br/s?k=${query.replace(/\s+/g, '+')}`,
        scrape: async (page) => {
            await page.waitForSelector('[data-component-type="s-search-result"]', { timeout: 10000 });
            return page.evaluate(() => {
                const item = document.querySelector('[data-component-type="s-search-result"]');
                if (!item) return null;
                const title = item.querySelector('h2 a span')?.innerText;
                const priceWhole = item.querySelector('span.a-price-whole')?.innerText;
                const priceFraction = item.querySelector('span.a-price-fraction')?.innerText;
                const link = item.querySelector('h2 a')?.href;
                const image = item.querySelector('.s-image')?.src;

                const price = `R$ ${priceWhole},${priceFraction}`;
                return { title, price, link, image };
            });
        }
    }
    // Adicionar aqui objetos para Casas Bahia, Ponto Frio, Shopee, etc. no futuro
};

// --- FUNÇÃO PRINCIPAL DA API ---
export async function POST(request) {
    const { query } = await request.json();

    if (!query) {
        return NextResponse.json({ error: 'Termo de busca é obrigatório' }, { status: 400 });
    }

    let browser = null;
    try {
        browser = await puppeteer.launch({
            args: chrome.args,
            executablePath: await chrome.executablePath,
            headless: chrome.headless,
        });

        // Roda todos os scrapers em paralelo para ganhar tempo
        const results = await Promise.allSettled(
            Object.entries(scrapers).map(async ([storeKey, scraperConfig]) => {
                const page = await browser.newPage();
                // Configurações para otimizar a velocidade
                await page.setRequestInterception(true);
                page.on('request', (req) => {
                    if (['image', 'stylesheet', 'font', 'media'].includes(req.resourceType())) {
                        req.abort();
                    } else {
                        req.continue();
                    }
                });

                const searchUrl = scraperConfig.url(query);
                await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 15000 });

                const data = await scraperConfig.scrape(page);
                await page.close();

                if (data && data.title && data.price) {
                    return { store: scraperConfig.name, ...data };
                } else {
                    // Se não encontrou dados, retorna um erro controlado para esta loja
                    throw new Error(`Não foi possível extrair dados de ${scraperConfig.name}`);
                }
            })
        );

        // Filtra os resultados para retornar apenas os que tiveram sucesso
        const successfulResults = results
            .filter(result => result.status === 'fulfilled')
            .map(result => result.value);

        return NextResponse.json(successfulResults, { status: 200 });

    } catch (error) {
        console.error('Erro geral no scraping:', error);
        return NextResponse.json({ error: 'Falha ao buscar os produtos. Tente novamente.' }, { status: 500 });
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}