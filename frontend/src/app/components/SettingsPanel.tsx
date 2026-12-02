"use client";

import { useEffect, useState } from "react";
import { Upload, Save, Image, X, CheckCircle, Loader2 } from "lucide-react";

const API_URL = "http://localhost:3001";

type BrandingSettings = {
  companyName: string;
  tagline: string;
  address: string;
  primaryColor: string;
  secondaryColor: string;
  emailSignature: string;
};

type QuoteTemplateSettings = {
  headerText: string;
  footerText: string;
  disclaimer: string;
};

type LogoSettings = {
  url: string;
  altText: string;
};

type AllSettings = {
  branding: BrandingSettings;
  quoteTemplate: QuoteTemplateSettings;
  logo: LogoSettings;
};

type SettingsPanelProps = {
  accessToken: string;
};

export default function SettingsPanel({ accessToken }: SettingsPanelProps) {
  const [settings, setSettings] = useState<AllSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadSettings() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/settings`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Could not load settings.");
      }
      setSettings(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSettings();
  }, [accessToken]);

  function updateSettings(section: keyof AllSettings, data: Partial<AllSettings[keyof AllSettings]>) {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [section]: { ...prev[section], ...data },
      };
    });
  }

  async function saveSettings(section: keyof AllSettings) {
    if (!settings) return;
    setSaving(section);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/settings`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ [section]: settings[section] }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Could not save settings.");
      }
      setSettings(result);
      setMessage(`${section} saved successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(null);
    }
  }

  async function handleLogoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
    if (!allowedTypes.includes(file.type)) {
      setError("Only image files are allowed (JPEG, PNG, GIF, WebP, SVG).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File size must be less than 5MB.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    const formData = new FormData();
    formData.append("logo", file);

    try {
      const response = await fetch(`${API_URL}/settings/logo/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Could not upload logo.");
      }
      setSettings((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          logo: { url: result.url, altText: result.altText },
        };
      });
      setMessage("Logo uploaded successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload logo.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function removeLogo() {
    setSettings((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        logo: { url: "", altText: "Company Logo" },
      };
    });
  }

  function saveLogoSettings() {
    saveSettings("logo");
  }

  if (loading) {
    return (
      <section className="mt-8">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--secondary)]" />
            <p className="text-sm text-[var(--secondary)]">Loading settings...</p>
          </div>
        </div>
      </section>
    );
  }

  if (!settings) {
    return (
      <section className="mt-8">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
          <p className="text-sm text-[var(--error)]">Could not load settings.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-8 space-y-6">
      {/* Branding Section */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[var(--foreground)]">Branding</h3>
          <button
            type="button"
            onClick={() => saveSettings("branding")}
            disabled={saving === "branding"}
            className="flex items-center gap-2 rounded-lg bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)] hover:bg-[var(--foreground)]/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving === "branding" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Branding
              </>
            )}
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Company Name</label>
            <input
              type="text"
              value={settings.branding.companyName}
              onChange={(e) => updateSettings("branding", { companyName: e.target.value })}
              maxLength={100}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Tagline</label>
            <input
              type="text"
              value={settings.branding.tagline}
              onChange={(e) => updateSettings("branding", { tagline: e.target.value })}
              maxLength={200}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Address</label>
            <textarea
              value={settings.branding.address}
              onChange={(e) => updateSettings("branding", { address: e.target.value })}
              maxLength={500}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              placeholder="Company address (one line per line)"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Primary Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={settings.branding.primaryColor}
                onChange={(e) => updateSettings("branding", { primaryColor: e.target.value })}
                className="h-10 w-14 rounded-lg border border-[var(--border)] cursor-pointer"
              />
              <input
                type="text"
                value={settings.branding.primaryColor}
                onChange={(e) => updateSettings("branding", { primaryColor: e.target.value })}
                maxLength={7}
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 uppercase"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Secondary Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={settings.branding.secondaryColor}
                onChange={(e) => updateSettings("branding", { secondaryColor: e.target.value })}
                className="h-10 w-14 rounded-lg border border-[var(--border)] cursor-pointer"
              />
              <input
                type="text"
                value={settings.branding.secondaryColor}
                onChange={(e) => updateSettings("branding", { secondaryColor: e.target.value })}
                maxLength={7}
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20 uppercase"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Email Signature</label>
            <textarea
              value={settings.branding.emailSignature}
              onChange={(e) => updateSettings("branding", { emailSignature: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              placeholder="Optional email signature"
            />
          </div>
        </div>
      </div>

      {/* Quote Template Section */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[var(--foreground)]">Quote Email Template</h3>
          <button
            type="button"
            onClick={() => saveSettings("quoteTemplate")}
            disabled={saving === "quoteTemplate"}
            className="flex items-center gap-2 rounded-lg bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)] hover:bg-[var(--foreground)]/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving === "quoteTemplate" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Template
              </>
            )}
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Header Text</label>
            <textarea
              value={settings.quoteTemplate.headerText}
              onChange={(e) => updateSettings("quoteTemplate", { headerText: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              placeholder="Text shown at the top of the quote email (after greeting)"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Footer Text</label>
            <textarea
              value={settings.quoteTemplate.footerText}
              onChange={(e) => updateSettings("quoteTemplate", { footerText: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              placeholder="Text shown at the bottom of the quote email (before disclaimer)"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Disclaimer</label>
            <textarea
              value={settings.quoteTemplate.disclaimer}
              onChange={(e) => updateSettings("quoteTemplate", { disclaimer: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
              placeholder="Legal disclaimer shown at the bottom of quote emails"
            />
          </div>
        </div>
      </div>

      {/* Logo Section */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-[var(--foreground)]">Logo</h3>
          <button
            type="button"
            onClick={saveLogoSettings}
            disabled={saving === "logo"}
            className="flex items-center gap-2 rounded-lg bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)] hover:bg-[var(--foreground)]/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving === "logo" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Logo Settings
              </>
            )}
          </button>
        </div>

        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="flex h-32 w-64 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)]">
            {settings.logo.url ? (
              <div className="relative">
                <img
                  src={`${API_URL}${settings.logo.url}`}
                  alt={settings.logo.altText}
                  className="max-h-full max-w-full object-contain"
                />
                <button
                  type="button"
                  onClick={removeLogo}
                  className="absolute top-2 right-2 rounded-full bg-[var(--error)]/90 p-1 text-[var(--error-foreground)] hover:bg-[var(--error)]"
                  aria-label="Remove logo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-[var(--secondary)]">
                <Image className="h-10 w-10" />
                <p className="text-sm">No logo uploaded</p>
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Alt Text</label>
              <input
                type="text"
                value={settings.logo.altText}
                onChange={(e) => updateSettings("logo", { altText: e.target.value })}
                maxLength={100}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--secondary)] outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                placeholder="Alt text for the logo"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--secondary)]">Upload New Logo</label>
              <div className="flex items-center gap-4">
                <label className="flex h-12 w-36 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-[var(--border)] bg-[var(--surface)] text-sm font-medium text-[var(--secondary)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)]">
                  <Upload className="mr-2 h-4 w-4" />
                  <span>Choose File</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="sr-only"
                    disabled={uploading}
                  />
                </label>
                {uploading && (
                  <div className="flex items-center gap-2 text-sm text-[var(--secondary)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--secondary)]" />
                    Uploading...
                  </div>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--secondary)]">
                Max 5MB. Supported formats: JPEG, PNG, GIF, WebP, SVG.
              </p>
            </div>

            {settings.logo.url && (
              <div className="rounded-lg bg-[var(--surface)] p-3 text-xs text-[var(--secondary)]">
                <p className="font-medium">Current logo URL:</p>
                <code className="block mt-1 break-all text-[var(--foreground)]">{`${API_URL}${settings.logo.url}`}</code>
              </div>
            )}
          </div>
        </div>
      </div>

      {message && (
        <div className="rounded-lg bg-[var(--success)]/10 p-3 text-sm text-[var(--success)] flex items-center gap-2">
          <CheckCircle className="h-4 w-4 flex-shrink-0" />
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-[var(--error)]/10 p-3 text-sm text-[var(--error)] flex items-center gap-2">
          <X className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}
    </section>
  );
}