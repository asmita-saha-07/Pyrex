# Pyrex Curriculum Study Materials

Place your module PDFs inside:

```
backend/content/modules/
├── module_01_introduction_to_python.pdf
├── module_02_python_fundamentals.pdf
├── module_03_control_flow.pdf
└── ...
```

Pyrex automatically detects, parses, and orders all `.pdf` files in `backend/content/modules/` on server startup!

### How to Add or Update Modules Anytime
1. **Via the Web UI**: Sign in at `/dashboard` and click **Upload Study PDF** — single-module PDFs are automatically saved to `backend/content/modules/` alongside existing modules (updating an existing module number replaces only that module without wiping others or breaking user progress).
2. **Via File System**: Drop new module PDFs directly into `backend/content/modules/` and click **Reload PDF** in the UI (or restart the backend).
3. **Via CLI**:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe curriculum_pdf.py sync
   # Or ingest a specific PDF:
   .\.venv\Scripts\python.exe curriculum_pdf.py ingest path\to\module_02.pdf
   ```

Set `GEMINI_API_KEY` in `backend/.env` to enable Gemini AI dynamic question generation grounded strictly in your module PDFs (when unset, Pyrex uses its sandbox-verified dynamic syllabus engine).
