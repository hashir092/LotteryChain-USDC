import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App';
import { WalletProvider } from './contexts/WalletContext';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <WalletProvider>
        <App />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#151E32',
              color: '#fff',
              border: '1px solid rgba(34, 211, 238, 0.2)',
              borderRadius: '12px',
            },
            success: { iconTheme: { primary: '#22D3EE', secondary: '#080B14' } },
            error: { iconTheme: { primary: '#F87171', secondary: '#080B14' } },
          }}
        />
      </WalletProvider>
    </BrowserRouter>
  </React.StrictMode>
);
