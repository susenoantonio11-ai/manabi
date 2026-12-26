"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { GrammarImportHistory, GrammarImportUploader } from "./grammar-import";
import { useI18n } from "@/lib/i18n/auth-i18n";

export function GrammarImportCenter() {
  const { t: tx } = useI18n();
  const [tick, setTick] = useState(0);
  return (
    <>
      <PageHeader
        title={tx("gi.import_dokumen_grammar")}
        description={tx("gi.upload_materi_grammar_pdf_docx")}
      />
      <Card className="mb-6 py-4">
        <CardContent className="px-4">
          <GrammarImportUploader onJobDone={() => setTick((t) => t + 1)} />
        </CardContent>
      </Card>
      <h2 className="mb-2 font-semibold">{tx("gi.riwayat_import")}</h2>
      <GrammarImportHistory refreshKey={tick} />
    </>
  );
}
