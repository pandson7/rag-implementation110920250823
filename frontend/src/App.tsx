import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = 'https://60pxxt0wkf.execute-api.us-east-1.amazonaws.com/prod';

interface Source {
  index: number;
  title: string;
  excerpt: string;
}

interface QueryResponse {
  answer: string;
  sources: Source[];
}

function App() {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<QueryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const result = await axios.post(`${API_URL}/query`, {
        query: query.trim()
      });

      setResponse(result.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'An error occurred while processing your query');
    } finally {
      setLoading(false);
    }
  };

  const sampleQuestions = [
    "What are the key principles of SaaS architecture?",
    "How does multi-tenancy work in cloud applications?",
    "What are the security considerations for SaaS platforms?",
    "Explain the scalability patterns mentioned in the documents",
    "What are the cost optimization strategies discussed?"
  ];

  return (
    <div className="App">
      <header className="App-header">
        <h1>RAG Document Query System</h1>
        <p>Ask questions about the uploaded documents using natural language</p>
      </header>

      <main className="main-content">
        <form onSubmit={handleSubmit} className="query-form">
          <div className="input-group">
            <textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter your question here..."
              rows={3}
              className="query-input"
              disabled={loading}
            />
            <button 
              type="submit" 
              disabled={loading || !query.trim()}
              className="submit-button"
            >
              {loading ? 'Processing...' : 'Ask Question'}
            </button>
          </div>
        </form>

        <div className="sample-questions">
          <h3>Sample Questions:</h3>
          <div className="questions-grid">
            {sampleQuestions.map((question, index) => (
              <button
                key={index}
                onClick={() => setQuery(question)}
                className="sample-question"
                disabled={loading}
              >
                {question}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="loading">
            <div className="spinner"></div>
            <p>Processing your query...</p>
          </div>
        )}

        {error && (
          <div className="error">
            <h3>Error</h3>
            <p>{error}</p>
          </div>
        )}

        {response && (
          <div className="response">
            <h3>Answer</h3>
            <div className="answer">
              {response.answer.split('\n').map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            {response.sources && response.sources.length > 0 && (
              <div className="sources">
                <h4>Sources</h4>
                {response.sources.map((source) => (
                  <div key={source.index} className="source">
                    <strong>[{source.index}] {source.title}</strong>
                    <p>{source.excerpt}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
