"use client";
import { useEffect } from "react";
import { boot } from "./behaviour";

export default function SiteClient(props: { email: string; subject: string; popupSeconds: number }) {
  const { email, subject, popupSeconds } = props;
  useEffect(() => boot({ email, subject, popupSeconds }), [email, subject, popupSeconds]);
  return null;
}
