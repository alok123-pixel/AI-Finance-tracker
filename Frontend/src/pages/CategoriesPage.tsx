import {
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
} from '../api/categories.api';
import { ApiError } from '../api/client';
import { FormAlert } from '../components/common/FormAlert';
import type { Category, TransactionType } from '../types/api.types';
import { getCached, invalidateCachePrefix, setCached } from '../utils/apiCache';

const COLOR_SWATCHES = [
  '#10b981',
  '#0284c7',
  '#7c3aed',
  '#ea580c',
  '#e11d48',
  '#ca8a04',
  '#0d9488',
  '#64748b',
];

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterType, setFilterType] = useState<TransactionType | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [color, setColor] = useState('#10b981');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState('');

  const loadCategories = useCallback(async () => {
    const cacheKey = 'categories:all';
    const cached = getCached<Category[]>(cacheKey);
    if (cached) {
      setCategories(cached);
      setLoading(false);
    }

    try {
      setErrorMsg('');
      const res = await fetchCategories({ includeInactive: true });
      setCategories(res.data.categories);
      setCached(cacheKey, res.data.categories, 60_000);
    } catch (err) {
      if (!cached) {
        setErrorMsg(
          err instanceof ApiError ? err.message : 'Failed to load categories.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const filtered = useMemo(() => {
    if (filterType === 'all') return categories;
    return categories.filter((c) => c.type === filterType);
  }, [categories, filterType]);

  const customCategories = filtered.filter((c) => !c.isSystem);
  const systemCategories = filtered.filter((c) => c.isSystem);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setType(filterType === 'income' ? 'income' : 'expense');
    setColor('#10b981');
    setIsActive(true);
    setModalErr('');
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color || '#10b981');
    setIsActive(cat.isActive);
    setModalErr('');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setModalErr('');
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing._id, {
          name: name.trim(),
          color,
          isActive,
        });
      } else {
        await createCategory({
          name: name.trim(),
          type,
          color,
        });
      }
      setModalOpen(false);
      invalidateCachePrefix('categories:');
      void loadCategories();
    } catch (err) {
      setModalErr(
        err instanceof ApiError ? err.message : 'Failed to save category.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`Delete custom category "${cat.name}"?`)) return;
    setErrorMsg('');
    try {
      await deleteCategory(cat._id);
      void loadCategories();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to delete category.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Income &amp; Expense{' '}
            <span className="font-serif-italic text-emerald-950">Categories</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Organize transactions with platform defaults and your own custom categories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative grid grid-cols-3 rounded-full border border-zinc-200/90 bg-zinc-100/80 p-1">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-full bg-white shadow-sm ring-1 ring-zinc-200/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                filterType === 'all'
                  ? 'translate-x-0'
                  : filterType === 'expense'
                    ? 'translate-x-full'
                    : 'translate-x-[200%]'
              }`}
            />
            {(['all', 'expense', 'income'] as const).map((t) => {
              const active = filterType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`relative z-10 inline-flex items-center justify-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors duration-200 ${
                    active
                      ? t === 'income'
                        ? 'text-forest'
                        : 'text-zinc-900'
                      : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {t === 'expense' && (
                    <ArrowDownRight
                      className={`h-3.5 w-3.5 transition-colors duration-200 ${
                        active ? 'text-rose-500' : 'text-zinc-400'
                      }`}
                    />
                  )}
                  {t === 'income' && (
                    <ArrowUpRight
                      className={`h-3.5 w-3.5 transition-colors duration-200 ${
                        active ? 'text-emerald-700' : 'text-zinc-400'
                      }`}
                    />
                  )}
                  {t}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-forest-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            New Category
          </button>
        </div>
      </div>

      {errorMsg && <FormAlert type="error" message={errorMsg} />}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm text-zinc-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading categories...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Custom Categories */}
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
              Your Custom Categories ({customCategories.length})
            </h2>

            {customCategories.length === 0 ? (
              <div className="fintara-card mt-3 p-8 text-center text-xs text-zinc-500">
                You haven&apos;t created any custom categories yet. Click{' '}
                <strong>New Category</strong> to add one.
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {customCategories.map((cat) => (
                  <div
                    key={cat._id}
                    className="group fintara-card fintara-card-interactive fintara-fade-slide flex items-center justify-between p-4"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-4 w-4 rounded-full transition-transform duration-300 group-hover:scale-125"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">
                          {cat.name}
                          {!cat.isActive && (
                            <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] text-zinc-500">
                              Inactive
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] capitalize text-zinc-500">
                          {cat.type}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Platform Default Categories */}
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
              Platform Default Categories ({systemCategories.length})
            </h2>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {systemCategories.map((cat) => (
                <div
                  key={cat._id}
                  className="group fintara-card fintara-card-interactive fintara-fade-slide flex items-center justify-between bg-zinc-50/40 p-4"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-4 w-4 rounded-full transition-transform duration-300 group-hover:scale-125"
                      style={{ backgroundColor: cat.color }}
                    />
                    <div>
                      <p className="text-sm font-semibold text-zinc-900">
                        {cat.name}
                      </p>
                      <p className="text-[11px] capitalize text-zinc-500">
                        {cat.type}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                    <Lock className="h-2.5 w-2.5" />
                    System
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-xs">
          <div className="fintara-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="text-lg font-semibold text-zinc-900">
                {editing ? 'Edit Custom Category' : 'New Custom Category'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              {modalErr && <FormAlert type="error" message={modalErr} />}

              {!editing && (
                <div className="relative grid grid-cols-2 rounded-full border border-zinc-200/90 bg-zinc-100/80 p-1">
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm ring-1 ring-zinc-200/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      type === 'income' ? 'translate-x-full' : 'translate-x-0'
                    }`}
                  />
                  {(['expense', 'income'] as const).map((t) => {
                    const active = type === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setType(t)}
                        className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold capitalize transition-colors duration-200 ${
                          active
                            ? t === 'income'
                              ? 'text-forest'
                              : 'text-zinc-900'
                            : 'text-zinc-500 hover:text-zinc-800'
                        }`}
                      >
                        {t === 'expense' ? (
                          <ArrowDownRight
                            className={`h-3.5 w-3.5 transition-colors duration-200 ${
                              active ? 'text-rose-500' : 'text-zinc-400'
                            }`}
                          />
                        ) : (
                          <ArrowUpRight
                            className={`h-3.5 w-3.5 transition-colors duration-200 ${
                              active ? 'text-emerald-700' : 'text-zinc-400'
                            }`}
                          />
                        )}
                        {t}
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Pet Care, Side Hustle"
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Color Tag
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        color === swatch
                          ? 'scale-110 border-zinc-900'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Select color ${swatch}`}
                    />
                  ))}
                </div>
              </div>

              {editing && (
                <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="accent-emerald-700"
                  />
                  Category is active
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-semibold text-white hover:bg-forest-hover disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editing ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
