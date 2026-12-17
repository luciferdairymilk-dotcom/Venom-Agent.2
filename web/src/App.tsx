import React, { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { VenomProvider } from "./context/VenomContext";

const HomePage = lazy(() => import("./pages/HomePage"));
const LiveIntelligencePage = lazy(() => import("./pages/LiveIntelligencePage"));
const MarketScannerPage = lazy(() => import("./pages/MarketScannerPage"));
const SignalHistoryPage = lazy(() => import("./pages/SignalHistoryPage"));
const PlatformsPage = lazy(() => import("./pages/PlatformsPage").then((m) => ({ default: m.PlatformsPage })));
const PerformanceCenterPage = lazy(() => import("./pages/PerformancePages").then((m) => ({ default: m.PerformanceCenterPage })));
const BacktestingLabPage = lazy(() => import("./pages/PerformancePages").then((m) => ({ default: m.BacktestingLabPage })));

const AboutPage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.AboutPage })));
const HowItWorksPage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.HowItWorksPage })));
const MethodologyPage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.MethodologyPage })));
const SupportPage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.SupportPage })));
const LegalDisclosurePage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.LegalDisclosurePage })));
const PrivacyPage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import("./pages/EditorialPages").then((m) => ({ default: m.TermsPage })));

const PricingPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.PricingPage })));
const LoginPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.RegisterPage })));
const DashboardPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.DashboardPage })));
const TelegramPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.TelegramPage })));
const SubscriptionPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.SubscriptionPage })));
const AdminDashboardPage = lazy(() => import("./pages/SaasPages").then((m) => ({ default: m.AdminDashboardPage })));

const RouteFallback: React.FC = () => (
  <div className="venom-container page-section">
    <div className="card" style={{ padding: "32px", textAlign: "center", color: "var(--text-secondary)" }}>
      <span className="mono" style={{ fontSize: "0.84rem" }}>Loading VENOM workspace module...</span>
    </div>
  </div>
);

export const App: React.FC = () => (
  <VenomProvider>
    <BrowserRouter>
      <Layout>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/live" element={<LiveIntelligencePage />} />
            <Route path="/scanner" element={<MarketScannerPage />} />
            <Route path="/signals" element={<SignalHistoryPage />} />
            <Route path="/performance" element={<PerformanceCenterPage />} />
            <Route path="/backtesting" element={<BacktestingLabPage />} />
            <Route path="/methodology" element={<MethodologyPage />} />
            <Route path="/platforms" element={<PlatformsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/telegram" element={<TelegramPage />} />
            <Route path="/subscription" element={<SubscriptionPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/legal" element={<LegalDisclosurePage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  </VenomProvider>
);

export default App;
