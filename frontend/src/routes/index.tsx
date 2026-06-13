import { component$, useSignal, useStyles$, useTask$, $ } from "@builder.io/qwik";
import "../global.css";
import config from "../../../config.json";
import styles from "./styles.css?inline";

interface BackendStatus {
  url: string;
  isHealthy: boolean;
  responseTime: number;
  lastChecked: number;
}

export default component$(() => {
  useStyles$(styles);
  const state = useSignal({
    backends: [] as BackendStatus[],
    activeBackend: null as BackendStatus | null,
    data: "...",
    loading: false,
    error: null as string | null,
  });

  const configValue = useSignal(config);

  // check health of all backends
  const checkHealth = $(async () => {
    if (!configValue.value) return;

    const checks = await Promise.all(
      configValue.value.backends.map(async (url: string) => {
        const start = Date.now();
        try {
          const res = await fetch(`${url}/health`, {
            signal: AbortSignal.timeout(configValue.value!.timeout),
          });
          return { url, isHealthy: res.ok, responseTime: Date.now() - start, lastChecked: Date.now() };
        } catch {
          return { url, isHealthy: false, responseTime: configValue.value!.timeout, lastChecked: Date.now() };
        }
      })
    );

    const backends = checks as BackendStatus[];

    // select the healthiest backend with the lowest latency
    const healthyBackends = backends.filter((b) => b.isHealthy);
    const activeBackend = healthyBackends.length > 0
      ? healthyBackends.reduce((best, current) =>
        current.responseTime < best.responseTime ? current : best
      )
      : null;

    state.value = {
      ...state.value,
      backends,
      activeBackend,
      data: healthyBackends.length === 0 ? "..." : state.value.data,
      error: healthyBackends.length > 0 ? null : "All backends down",
    };
  });


  // make a request to the active backend
  const makeRequest = $(async (endpoint: string) => {
    if (!configValue.value || !state.value.activeBackend) return;
    state.value.loading = true;

    for (let i = 0; i < configValue.value.retryAttempts; i++) {
      try {
        await checkHealth();
        const active = state.value.activeBackend;
        if (!active) throw new Error("No healthy backend");

        const res = await fetch(`${active.url}${endpoint}`, {
          signal: AbortSignal.timeout(configValue.value.timeout),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        state.value = { ...state.value, data: JSON.stringify(await res.json(), null, 2), loading: false };
        return;
      } catch (err) {
        if (state.value.activeBackend) state.value.activeBackend.isHealthy = false;
        if (i < configValue.value.retryAttempts - 1) await new Promise((r) => setTimeout(r, 1000));
      }
    }

    state.value = { ...state.value, loading: false, error: "Request failed" };
  });

  // set the backends up and checke their health  
  useTask$(async () => {
    state.value.backends = configValue.value.backends.map((url: string) => ({
      url,
      isHealthy: false,
      responseTime: 0,
      lastChecked: 0,
    }));
    await checkHealth();
  });

  return (
    <div class="container">
      <div class="status-section">
        <h2>Backend Status</h2>
        <div class="backends-grid">
          {state.value.backends.map((b) => (
            <div key={b.url} class={`backend-card ${b.isHealthy ? "healthy" : "unhealthy"}`}>
              <h3>{b.url}</h3>
              <p>Status: <strong>{b.isHealthy ? "Online" : "Offline"}</strong></p>
              <p>Response: {b.responseTime}ms</p>
            </div>
          ))}
        </div>
      </div>

      <div class="active-section">
        <h2>Active Backend</h2>
        {state.value.activeBackend ? (
          <p>Using: {state.value.activeBackend.url} ({state.value.activeBackend.responseTime}ms)</p>
        ) : (
          <p class="error">No healthy backend</p>
        )}
      </div>

      <div class="data-section">
        <h2>Response</h2>
        {state.value.loading && <p>Loading...</p>}
        {state.value.error && <p class="error">{state.value.error}</p>}
        {state.value.data && !state.value.loading && <pre>{state.value.data}</pre>}
      </div>

      <div class="controls">
        <button onClick$={() => makeRequest("/data")}>Fetch Data</button>
        <button onClick$={() => checkHealth()}>Check Health</button>
      </div>
    </div>
  );
});

