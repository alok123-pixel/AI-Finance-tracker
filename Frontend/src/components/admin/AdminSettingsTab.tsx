import {
  AlertTriangle,
  Loader2,
  Plus,
  Power,
  Save,
  Tags,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createSystemCategory,
  deleteSystemCategory,
  fetchSystemCategories,
  fetchSystemConfig,
  updateSystemCategory,
  updateSystemConfig,
  type SystemConfigData,
} from '../../api/admin.api';
import { ApiError } from '../../api/client';
import type { Category, TransactionType } from '../../types/api.types';
import { FormAlert } from '../common/FormAlert';

const SWATCHES = ['#10b981', '#0284c7', '#7c3aed', '#ea580c', '#e11d48', '#0d9488'];

export function AdminSettingsTab() {
  const [config, setConfig] = useState<SystemConfigData | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Editable config state
  const [allowRegistrations, setAllowRegistrations] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiDailyRequestLimit, setAiDailyRequestLimit] = useState('60');
  const [aiDailyTokenLimit, setAiDailyTokenLimit] = useState('100000');
  const [thresholdsInput, setThresholdsInput] = useState('80, 100');
  const [savingConfig, setSavingConfig] = useState(false);

  // Create system category state
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<TransactionType>('expense');
  const [catColor, setCatColor] = useState('#10b981');
  const [creatingCat, setCreatingCat] = useState(false);
  const [busyCatId, setBusyCatId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setErrorMsg('');
      const [cfgRes, catRes] = await Promise.all([
        fetchSystemConfig(),
        fetchSystemCategories(),
      ]);
      const cfg = cfgRes.data.config;
      setConfig(cfg);
      setAllowRegistrations(cfg.allowRegistrations);
      setMaintenanceMode(cfg.maintenanceMode);
      setAiEnabled(cfg.aiEnabled);
      setAiDailyRequestLimit(String(cfg.aiDailyRequestLimit));
      setAiDailyTokenLimit(String(cfg.aiDailyTokenLimit));
      setThresholdsInput(cfg.defaultBudgetThresholds.join(', '));
      setCategories(catRes.data.categories);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Failed to load platform configuration.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const parsedThresholds = thresholdsInput
      .split(',')
      .map((s) => Math.round(Number(s.trim())))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 200);

    if (parsedThresholds.length === 0 || parsedThresholds.length > 5) {
      setErrorMsg(
        'Provide 1 to 5 valid integer budget thresholds between 1 and 200.'
      );
      return;
    }

    const reqLimit = Number(aiDailyRequestLimit);
    const tokenLimit = Number(aiDailyTokenLimit);
    if (!Number.isFinite(reqLimit) || reqLimit < 1) {
      setErrorMsg('Daily AI request limit must be at least 1.');
      return;
    }
    if (!Number.isFinite(tokenLimit) || tokenLimit < 1000) {
      setErrorMsg('Daily AI token limit must be at least 1000.');
      return;
    }

    setSavingConfig(true);
    try {
      const res = await updateSystemConfig({
        allowRegistrations,
        maintenanceMode,
        aiEnabled,
        aiDailyRequestLimit: reqLimit,
        aiDailyTokenLimit: tokenLimit,
        defaultBudgetThresholds: [...new Set(parsedThresholds)].sort((a, b) => a - b),
      });
      setConfig(res.data.config);
      setThresholdsInput(res.data.config.defaultBudgetThresholds.join(', '));
      setSuccessMsg('Platform configuration updated successfully.');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to update platform configuration.'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (catName.trim().length < 2) {
      setErrorMsg('Category name must be at least 2 characters.');
      return;
    }
    setCreatingCat(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await createSystemCategory({
        name: catName.trim(),
        type: catType,
        color: catColor,
      });
      setCatName('');
      setSuccessMsg('System category added.');
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to create system category.'
      );
    } finally {
      setCreatingCat(false);
    }
  };

  const handleToggleCategory = async (cat: Category) => {
    setBusyCatId(cat._id);
    setErrorMsg('');
    try {
      await updateSystemCategory(cat._id, { isActive: !cat.isActive });
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to update category.'
      );
    } finally {
      setBusyCatId(null);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Delete system category "${cat.name}"?`)) return;
    setBusyCatId(cat._id);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await deleteSystemCategory(cat._id);
      setSuccessMsg(`Deleted system category "${cat.name}".`);
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to delete category.'
      );
    } finally {
      setBusyCatId(null);
    }
  };

  if (loading) {
    return (
      <div className="fintara-card flex items-center justify-center py-16 text-xs text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
        Loading governance settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {errorMsg && <FormAlert type="error" message={errorMsg} />}
      {successMsg && <FormAlert type="success" message={successMsg} />}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Global Platform Config */}
        <form
          onSubmit={handleSaveConfig}
          className="fintara-card space-y-5 p-6 lg:col-span-5"
        >
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Platform Controls
            </h2>
            <p className="text-xs text-zinc-500">
              Manage maintenance mode, registrations, AI quotas, and default budget thresholds.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5">
              <div>
                <p className="font-semibold text-zinc-900">Allow New Registrations</p>
                <p className="text-[11px] text-zinc-500">Enable public sign-ups</p>
              </div>
              <input
                type="checkbox"
                checked={allowRegistrations}
                onChange={(e) => setAllowRegistrations(e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5">
              <div>
                <p className="font-semibold text-zinc-900">AI Features Enabled</p>
                <p className="text-[11px] text-zinc-500">Master switch for all AI routes</p>
              </div>
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-700"
              />
            </label>

            <label
              className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                maintenanceMode
                  ? 'border-amber-300 bg-amber-50/70'
                  : 'border-zinc-200'
              }`}
            >
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-zinc-900">
                  {maintenanceMode && (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  )}
                  Maintenance Mode
                </p>
                <p className="text-[11px] text-zinc-500">
                  Blocks non-admin API traffic with 503
                </p>
              </div>
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="h-4 w-4 accent-amber-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-zinc-700">
                AI Req Limit / Day
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={aiDailyRequestLimit}
                onChange={(e) => setAiDailyRequestLimit(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs tabular-nums outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-zinc-700">
                AI Token Limit / Day
              </label>
              <input
                type="number"
                min={1000}
                max={10000000}
                value={aiDailyTokenLimit}
                onChange={(e) => setAiDailyTokenLimit(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs tabular-nums outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="mb-1 block font-semibold text-zinc-700">
              Default Budget Thresholds (% comma-separated)
            </label>
            <input
              type="text"
              value={thresholdsInput}
              onChange={(e) => setThresholdsInput(e.target.value)}
              placeholder="80, 100"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-zinc-400">
              {config?.updatedAt
                ? `Updated ${new Date(config.updatedAt).toLocaleString()}`
                : 'Default settings'}
            </span>
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60"
            >
              {savingConfig ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Config
            </button>
          </div>
        </form>

        {/* System Categories Manager */}
        <div className="fintara-card p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Tags className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Platform System Categories
              </h2>
              <p className="text-xs text-zinc-500">
                Default categories available globally to all users.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleCreateCategory}
            className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-zinc-100 bg-mint-surface/60 p-3"
          >
            <input
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New system category..."
              className="min-w-[160px] flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-emerald-500"
            />

            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as TransactionType)}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 outline-none"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>

            <div className="flex items-center gap-1">
              {SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCatColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`h-5 w-5 rounded-full transition ${
                    catColor === hex ? 'ring-2 ring-forest ring-offset-1' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={creatingCat}
              className="inline-flex items-center gap-1 rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60"
            >
              {creatingCat ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add
            </button>
          </form>

          <div className="mt-4 grid max-h-[380px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {categories.map((cat) => (
              <div
                key={cat._id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                  cat.isActive
                    ? 'border-zinc-200/80 bg-white'
                    : 'border-zinc-200 bg-zinc-50 opacity-65'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color || '#10b981' }}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-900">
                      {cat.name}
                    </p>
                    <p className="text-[10px] capitalize text-zinc-500">
                      {cat.type} &bull; {cat.isActive ? 'Active' : 'Inactive'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={busyCatId === cat._id}
                    onClick={() => void handleToggleCategory(cat)}
                    title={cat.isActive ? 'Deactivate' : 'Activate'}
                    className="rounded-full p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40"
                  >
                    <Power className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyCatId === cat._id}
                    onClick={() => void handleDeleteCategory(cat)}
                    title="Delete"
                    className="rounded-full p-1 text-zinc-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
