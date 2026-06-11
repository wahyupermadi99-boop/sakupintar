var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json());
  let ai = null;
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    ai = new import_genai.GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  app.post("/api/analyze", async (req, res) => {
    try {
      const { transactions, budgets, debts, totalIncome, totalExpense } = req.body;
      if (!ai) {
        return res.status(503).json({
          error: "Gemini API Key is not configured on the server. Continuing in local-analysis mode."
        });
      }
      const transactionSummary = transactions && transactions.length > 0 ? transactions.map((t) => `- ${t.date} | [${t.type.toUpperCase()}] ${t.description || "Tanpa keterangan"} | Rp ${t.amount.toLocaleString("id-ID")} | Pos: ${t.category}`).join("\n") : "Tidak ada transaksi bulan ini.";
      const budgetSummary = budgets && budgets.length > 0 ? budgets.map((b) => `- Pos ${b.name}: Alokasi Rp ${b.allocated.toLocaleString("id-ID")} | Terpakai Rp ${b.spent.toLocaleString("id-ID")} | Status: ${b.spent > b.allocated ? "Overbudget" : "Aman"}`).join("\n") : "Belum membuat pos budget.";
      const debtSummary = debts && debts.length > 0 ? debts.map((d) => `- ${d.name}: Cicilan Rp ${d.monthlyPayment.toLocaleString("id-ID")}/bulan (Sisa Hutang: Rp ${d.totalAmount.toLocaleString("id-ID")})`).join("\n") : "Tidak memiliki hutang/cicilan.";
      const totalMonthlyDebt = debts ? debts.reduce((sum, d) => sum + d.monthlyPayment, 0) : 0;
      const debtRatio = totalIncome > 0 ? totalMonthlyDebt / totalIncome * 100 : 0;
      const prompt = `
Anda adalah seorang Financial Planner & Konsultan Keuangan Pribdi Terbaik di Indonesia.
Analisis data keuangan pribadi pengguna berikut ini secara mendalam, cerdas, ramah, enerjik dan penuh motivasi. Berikan evaluasi rasio keuangan, kesehatan pos belanja, dan saran taktis yang konkret.

### DATA KEUANGAN PENGGUNA:
- **Total Pemasukan Bulan ini**: Rp ${totalIncome.toLocaleString("id-ID")}
- **Total Pengeluaran Bulan ini**: Rp ${totalExpense.toLocaleString("id-ID")}
- **Rasio Hutang Bulanan**: ${debtRatio.toFixed(1)}% (Total cicilan bulanan: Rp ${totalMonthlyDebt.toLocaleString("id-ID")} dari Total Pemasukan)

### BREAKDOWN BUDGET / POS PADA GAJI:
${budgetSummary}

### RINCIAN HUTANG & CICILAN:
${debtSummary}

### HISTORI TRANSAKSI BULAN INI:
${transactionSummary}

---
### TUGAS ANALISIS ANDA:
1. **Analisis Kesehatan Finansial**: Berikan skor kesehatan finansial keseluruhan (0 s.d 100) dan berikan argumen singkat di baliknya.
2. **Evaluasi Budget**: Berikan analisis pos-pos anggaran mana yang bermasalah (overbudget) dan bagaimana cara menanganinya secara konkret. Apakah pembagian pos gaji sudah ideal (misal 50% Kebutuhan, 30% Keinginan, 20% Tabungan)?
3. **Analisis Rasio Hutang**: Berikan status rasio hutang saat ini:
   - Di bawah 30%: Sehat (Aman).
   - 30% - 35%: Batas Waspada.
   - Di atas 35%: Bahaya / Kritis (Harus direstrukturisasi).
4. **3 Rekomendasi Paling Konkret & Taktis (Actionable Advice)**: Berikan saran praktis, hemat, dan kreatif untuk meningkatkan kesehatan keuangan pengguna di bulan depan. Gunakan sapaan yang ramah, hangat, dan informatif.

### FORMAT OUTPUT (Kembalikan HARUS dalam format JSON murni berstruktur persis berikut ini, NO wrapper, NO markdown formatting di luar JSON, NO escape error):
{
  "healthScore": <integer 0-100>,
  "debtRatio": <float rasio hutang persen>,
  "debtStatus": "<sehat | waspada | bahaya>",
  "reportMarkdown": "<String berformat Markdown lengkap, gunakan emoji, sub-judul, bullet points, dan tip taktis>"
}
`;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });
      const responseText = response.text;
      if (!responseText) {
        throw new Error("Model generated an empty response");
      }
      const analysisData = JSON.parse(responseText.trim());
      res.json(analysisData);
    } catch (error) {
      console.error("Gemini Analysis Server Error:", error);
      res.status(500).json({ error: error?.message || "Terjadi kesalahan saat meminta analisis AI." });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}
startServer();
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
//# sourceMappingURL=server.cjs.map
