import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { VenomProvider } from "./context/VenomContext";
import {
  AboutPage,
  HowItWorksPage,
  MethodologyPage,
  PrivacyPage,
  SupportPage,
  TermsPage,
} from "./pages/EditorialPages";
import { HomePage } from "./pages/HomePage";
import { LiveIntelligencePage } from "./pages/LiveIntelligencePage";
import { BacktestingLabPage, PerformanceCenterPage } from "./pages/PerformancePages";
import { PlatformsPage } from "./pages/PlatformsPage";
import {
  AdminDashboardPage,
  DashboardPage,
  LoginPage,
  PricingPage,
  RegisterPage,
  SubscriptionPage,
  TelegramPage,
} from "./pages/SaasPages";

export const App: React.FC = () => (
  <VenomProvider>
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/platforms" element={<PlatformsPage />} />
          <Route path="/live" element={<LiveIntelligencePage />} />
          <Route path="/performance" element={<PerformanceCenterPage />} />
          <Route path="/backtesting" element={<BacktestingLabPage />} />
          <Route path="/methodology" element={<MethodologyPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/telegram" element={<TelegramPage />} />
          <Route path="/subscription" element={<SubscriptionPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  </VenomProvider>
);

export default App;
