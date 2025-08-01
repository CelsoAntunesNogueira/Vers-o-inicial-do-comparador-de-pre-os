// app/page.js
'use client';

import { useState } from 'react';

// Componente para exibir o card de um produto
function ProductCard({ result }) {
    if (!result || !result.title || !result.price) {
        return (
            <div className="w-full h-full flex flex-col justify-center items-center bg-gray-800 rounded-lg p-4 border border-gray-700">
                <p className="text-gray-400">Produto não encontrado</p>
                <p className="text-sm text-gray-500">ou falha na busca</p>
            </div>
        );
    }

    return (
        <a href={result.link} target="_blank" rel="noopener noreferrer" className="w-full h-full block bg-gray-800 rounded-lg p-4 border border-gray-700 hover:border-blue-500 transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex flex-col h-full">
                {result.image && <img src={result.image} alt={result.title} className="w-full h-40 object-contain rounded-md mb-4" />}
                <h3 className="text-sm font-semibold text-gray-200 flex-grow">{result.title}</h3>
                <p className="text-xl font-bold text-green-400 mt-2">{result.price}</p>
                <p className="text-xs text-blue-400 mt-1">Ver na {result.store}</p>
            </div>
        </a>
    );
}


export default function HomePage() {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    // Lista de lojas que estamos buscando, para garantir a ordem das colunas
    const stores = ['Mercado Livre', 'Magazine Luiza', 'Amazon'];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!query) {
            setError('Por favor, digite o que você quer buscar.');
            return;
        }

        setIsLoading(true);
        setResults([]);
        setError('');

        try {
            const response = await fetch('/api/scrape', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query }),
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.error || 'Falha na busca.');
            }

            const data = await response.json();
            setResults(data);

        } catch (err) {
            setError(err.message);
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="flex min-h-screen flex-col items-center bg-gray-900 text-white p-4 sm:p-8">
            <div className="w-full max-w-5xl">
                <header className="text-center mb-8">
                    <h1 className="text-4xl md:text-5xl font-bold mb-2">Busca Preço ⚡</h1>
                    <p className="text-gray-400">Compare preços nas principais lojas do Brasil.</p>
                </header>

                <form onSubmit={handleSubmit} className="flex gap-2 mb-10">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Ex: iPhone 15 Pro 256GB"
                        className="flex-grow p-4 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 w-32 text-white font-bold rounded-lg transition-colors"
                    >
                        {isLoading ? (
                            <div className="spinner-border animate-spin inline-block w-5 h-5 border-2 rounded-full" role="status"></div>
                        ) : 'Buscar'}
                    </button>
                </form>

                {error && <p className="text-center text-red-500">{error}</p>}

                {/* Grade de Resultados */}
                {isLoading && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                        {stores.map(storeName => (
                            <div key={storeName} className="bg-gray-800 rounded-lg p-4 border border-gray-700 animate-pulse">
                                <div className="bg-gray-700 h-40 w-full rounded-md mb-4"></div>
                                <div className="h-4 bg-gray-700 rounded w-3/4 mb-2"></div>
                                <div className="h-4 bg-gray-700 rounded w-1/2"></div>
                                <div className="h-8 bg-gray-700 rounded w-1/3 mt-4"></div>
                            </div>
                        ))}
                    </div>
                )}

                {!isLoading && results.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                        {stores.map(storeName => {
                            const resultForStore = results.find(r => r.store === storeName);
                            return (
                                <div key={storeName}>
                                    <h2 className="text-xl font-bold mb-3 text-center">{storeName}</h2>
                                    <ProductCard result={resultForStore} />
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </main>
    );
}