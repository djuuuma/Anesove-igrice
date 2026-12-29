import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { AuthProvider } from './auth/AuthProvider';
import { Dnevni } from './launcher/Dnevni';
import { Home } from './launcher/Home';
import { Leaderboard } from './launcher/Leaderboard';
import { Login } from './launcher/Login';
import { PendingScores } from './launcher/PendingScores';
import { Play } from './launcher/Play';
import { Profil } from './launcher/Profil';
import { RequireAuth } from './launcher/RequireAuth';
import { Settings } from './launcher/Settings';
import { UlazProvider } from './launcher/UlazProvider';
import { initTheme } from './lib/theme';
import { initInstallPrompt } from './lib/pwa';
import '@fontsource-variable/baloo-2';
import './launcher/styles.css';
import './launcher/pocetna.css';
import './launcher/uvod/uvod.css';

initTheme();
initInstallPrompt();
// Service worker spremi sve igre (4 MB) za rad bez interneta. Pri prvoj posjeti sačeka da se otvoreni ekran učita,
// jer bi mu inače uzimao vezu; poslije ide odmah, da nova verzija stigne prije nego što igra krene.
if (navigator.serviceWorker?.controller) registerSW({ immediate: true });
else setTimeout(() => registerSW({ immediate: true }), 4000);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      {/* Šalje rezultate koji su čekali na telefonu (bez interneta). */}
      <PendingScores />
      <BrowserRouter>
        <UlazProvider>
          <Routes>
            <Route path="/prijava" element={<Login />} />
            <Route path="/postavke" element={<Settings />} />
            <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
            {/* „profil“ nikad ne smije biti slug igre (rute bez parametra imaju prednost). */}
            <Route path="/profil" element={<RequireAuth><Profil /></RequireAuth>} />
            <Route path="/profil/:ime" element={<RequireAuth><Profil /></RequireAuth>} />
            {/* „dnevni“ također nikad ne smije biti slug igre. */}
            <Route path="/dnevni" element={<RequireAuth><Dnevni /></RequireAuth>} />
            <Route path="/:slug" element={<RequireAuth><Play /></RequireAuth>} />
            <Route path="/:slug/rang-lista" element={<RequireAuth><Leaderboard /></RequireAuth>} />
          </Routes>
        </UlazProvider>
      </BrowserRouter>
      <Analytics />
    </AuthProvider>
  </StrictMode>,
);
