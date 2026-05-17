import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage';
import ResultPage from './pages/ResultPage';
import PaySuccessPage from './pages/PaySuccessPage';

const App: React.FC = () => {
  return (
    <BrowserRouter basename="/suanming">
      <div className="min-h-screen bg-fate-bg font-sans text-fate-text">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/result" element={<ResultPage />} />
          <Route path="/pay-success" element={<PaySuccessPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
};

export default App;
