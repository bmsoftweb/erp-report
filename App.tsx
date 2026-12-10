import React, { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './app/page';
import Relatorios from './app/relatorios/page';
import { LayoutApp } from '@/components/LayoutApp';

// Designer e prévia (com o gerador de PDF) só baixam quando abertos
const Desenhar = lazy(() => import('./app/desenhar/page'));
const Ver = lazy(() => import('./app/ver/page'));

/** Uma rota por tela */
export const App: React.FC = () => (
  <Suspense>
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/desenhar/:id" element={<Desenhar />} />
      <Route path="/ver/:id" element={<Ver />} />
      <Route path="/publico/:link" element={<Ver publico />} />
      <Route element={<LayoutApp />}>
        <Route path="/relatorios" element={<Relatorios />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);
