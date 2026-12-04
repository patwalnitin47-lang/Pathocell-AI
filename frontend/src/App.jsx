import React, { useState, useEffect } from 'react';
import LandingLogin from './pages/LandingLogin';
import Workspace from './pages/Workspace';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('pathocell_user');
    if (saved === 'logged_out') return null;
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return {
      id: 1,
      name: "Dr. Sanket Kumar Tiwari",
      initials: "SKT",
      role: "Pathologist",
      email: "dr.tiwari@pathocell.ai"
    };
  });

  const handleLoginSuccess = (userData, token) => {
    setUser(userData);
    localStorage.setItem('pathocell_user', JSON.stringify(userData));
    if (token) localStorage.setItem('pathocell_token', token);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.setItem('pathocell_user', 'logged_out');
    localStorage.removeItem('pathocell_token');
  };

  return user ? (
    <Workspace user={user} onLogout={handleLogout} />
  ) : (
    <LandingLogin onLoginSuccess={handleLoginSuccess} />
  );
}
