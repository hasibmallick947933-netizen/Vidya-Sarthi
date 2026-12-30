"use client";

import React, { useId, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export function CloudinaryImageUpload({
  label,
  value,
  onChange,
  folder = "profiles",
  required = false,
  hint = "Upload a clear passport/profile photograph (JPG/PNG/WebP).",
}: {
  label: string;
  value?: string;
  onChange: (url: string) => void;
  folder?: "profiles" | "attendance";
  required?: boolean;
  hint?: string;
}) {
  const inputId = useId();
  const { getIdToken } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | undefined>();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(undefined);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Authentication required.");

      const sig = await apiRequest<{
        cloudName: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        signature: string;
      }>("/uploads/cloudinary-signature", {
        method: "POST",
        token,
        body: JSON.stringify({ folder, resourceType: "image" }),
      });

      const body = new FormData();
      body.append("file", file);
      body.append("api_key", sig.apiKey);
      body.append("timestamp", String(sig.timestamp));
      body.append("folder", sig.folder);
      body.append("signature", sig.signature);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
        { method: "POST", body }
      );
      const uploaded = (await uploadRes.json()) as {
        secure_url?: string;
        error?: { message: string };
      };
      if (!uploadRes.ok || !uploaded.secure_url) {
        throw new Error(uploaded.error?.message ?? "Image upload failed.");
      }

      onChange(uploaded.secure_url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="vs-field">
      <label className="vs-label" htmlFor={inputId}>
        {label}
        {required ? " *" : ""}
      </label>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          padding: "0.6rem 0.75rem",
          borderRadius: "var(--vs-radius-md)",
          border: "1px solid var(--vs-border-subtle)",
          background: "var(--vs-bg-secondary)",
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: "var(--vs-radius-md)",
            border: "1px solid var(--vs-border-subtle)",
            background: "var(--vs-surface-elevated)",
            display: "grid",
            placeItems: "center",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {value ? (
            <img
              src={value}
              alt="Uploaded preview"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          ) : (
            <span
              className="material-symbols-outlined"
              style={{ color: "var(--vs-surface-brand)" }}
              aria-hidden="true"
            >
              photo_camera
            </span>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <input
            id={inputId}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={uploading}
            style={{ width: "100%", fontSize: "0.82rem" }}
          />
          <span className="vs-hint" style={{ display: "block", marginTop: 4 }}>
            {uploading
              ? "Uploading image securely…"
              : value
                ? "Image uploaded and attached."
                : hint}
          </span>
        </div>
      </div>

      {/* Enforce browser required check cleanly when required=true */}
      <input
        type="text"
        value={value ?? ""}
        onChange={() => {}}
        required={required}
        tabIndex={-1}
        aria-hidden="true"
        className="vs-visually-hidden"
      />

      {uploadError ? <span className="vs-error-text">{uploadError}</span> : null}
    </div>
  );
}
