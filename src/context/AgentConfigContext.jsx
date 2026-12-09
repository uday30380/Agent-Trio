import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_AGENT_CONFIG } from '../agents/prompts.js';
import { DEFAULT_TEMPLATES } from '../utils/constants.js';
import {
  getAgentConfig,
  getTemplates,
  saveAgentConfig,
  saveAllTemplates,
} from '../firebase/db.js';
import { seedDefaults as runSeedDefaults } from '../firebase/seed.js';
import { useAuth } from './AuthContext.jsx';

const AgentConfigContext = createContext(null);

export function AgentConfigProvider({ children }) {
  const { isAuthenticated, isFirebaseConfigured } = useAuth();
  const [agentConfig, setAgentConfig] = useState(() => structuredClone(DEFAULT_AGENT_CONFIG));
  const [templates, setTemplates] = useState(() => ({ ...DEFAULT_TEMPLATES }));
  const [loading, setLoading] = useState(false);

  const reloadConfig = useCallback(async () => {
    if (!isFirebaseConfigured || !isAuthenticated) {
      setAgentConfig(structuredClone(DEFAULT_AGENT_CONFIG));
      setTemplates({ ...DEFAULT_TEMPLATES });
      return;
    }
    setLoading(true);
    try {
      const [cfg, tpls] = await Promise.all([getAgentConfig(), getTemplates()]);
      setAgentConfig(cfg);
      setTemplates(tpls);
    } catch (error) {
      console.warn('Using fallback agent config/templates:', error?.message || error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isFirebaseConfigured]);

  useEffect(() => {
    let active = true;
    if (!isFirebaseConfigured || !isAuthenticated) {
      return undefined;
    }
    Promise.all([getAgentConfig(), getTemplates()])
      .then(([cfg, tpls]) => {
        if (!active) return;
        setAgentConfig(cfg);
        setTemplates(tpls);
      })
      .catch((error) => {
        console.warn('Using fallback agent config/templates:', error?.message || error);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, isFirebaseConfigured]);

  const updateAgentConfig = useCallback(async (nextConfig) => {
    const saved = await saveAgentConfig(nextConfig);
    setAgentConfig(saved);
    return saved;
  }, []);

  const resetAgentConfig = useCallback(async () => {
    const defaults = structuredClone(DEFAULT_AGENT_CONFIG);
    const saved = await saveAgentConfig(defaults);
    setAgentConfig(saved);
    return saved;
  }, []);

  const updateTemplates = useCallback(async (nextTemplates) => {
    await saveAllTemplates(nextTemplates);
    setTemplates(nextTemplates);
    return nextTemplates;
  }, []);

  const seedDefaults = useCallback(async () => {
    const result = await runSeedDefaults();
    await reloadConfig();
    return result;
  }, [reloadConfig]);

  const value = useMemo(
    () => ({
      agentConfig,
      templates,
      loading,
      reloadConfig,
      updateAgentConfig,
      resetAgentConfig,
      updateTemplates,
      seedDefaults,
    }),
    [
      agentConfig,
      templates,
      loading,
      reloadConfig,
      updateAgentConfig,
      resetAgentConfig,
      updateTemplates,
      seedDefaults,
    ]
  );

  return <AgentConfigContext.Provider value={value}>{children}</AgentConfigContext.Provider>;
}

export function useAgentConfig() {
  const ctx = useContext(AgentConfigContext);
  if (!ctx) throw new Error('useAgentConfig must be used inside <AgentConfigProvider>');
  return ctx;
}
