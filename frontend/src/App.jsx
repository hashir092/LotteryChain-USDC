import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Landing from './pages/Landing';
import LotteryPage from './pages/LotteryPage';
import HowItWorks from './pages/HowItWorks';
import Winners from './pages/Winners';
import MyAccount from './pages/MyAccount';
import Admin from './pages/Admin';
import Footer from './components/Footer';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-primary">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/lottery" element={<LotteryPage />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/winners" element={<Winners />} />
          <Route path="/account" element={<MyAccount />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
