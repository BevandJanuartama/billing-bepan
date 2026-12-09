"use client";

import { useParams } from "next/navigation";
import { BillEditor } from "@/components/bill-editor";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <BillEditor id={id === "baru" ? null : id} />;
}
