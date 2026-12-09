# PDF White-Label Platform

A production-quality, web-based Interactive PDF Editor and White-Labeling Platform.

## Architecture

**Unified single-URL architecture** — the user only needs to access `http://localhost:3000`:
- **Frontend**: Next.js 16 (App Router, TypeScript, Tailwind CSS v4) on port 3000
- **Backend**: FastAPI (Python 3.13, PyMuPDF) on port 8000
- Next.js rewrites `/api/*` to FastAPI — zero CORS issues, one URL for everything

## Features

### Phase 1 (Implemented)
- Upload PDF files via drag & drop or file browser
- Automatic PDF analysis — extracts text, images, links with exact positions
- Page-by-page rendering in browser
- Text element overlay — click any text to edit it
- **True text replacement** using PyMuPDF redactions (not just visual overlay)
- Image element selection and replacement
- **Custom Header builder** — logo, company name, tagline, website, colors
- **Custom Footer builder** — left/center/right text, page numbers, colors
- Hyperlink detection and management
- Page thumbnail navigator
- Save edit operations (operation log model — original PDF never modified)
- Export PDF with all edits + branding applied
- Download final PDF
- Dashboard with document management

## Quick Start

### 1. Install (first time only)

**Windows:**
```bat
install.bat
```

**Mac/Linux:**
```bash
pip install -r backend/requirements.txt
cd frontend && npm install
```

### 2. Start the platform

**Windows:**
```bat
start.bat
```

**Mac/Linux:**
```bash
# Terminal 1
cd backend && uvicorn app.main:app --reload --port 8000

# Terminal 2  
cd frontend && npm run dev
```

### 3. Open in browser

```
http://localhost:3000
```

API docs: `http://localhost:8000/docs`

## Usage Workflow

1. **Upload PDF** — Drag & drop any PDF on the dashboard
2. **Wait for analysis** — Takes 2–10 seconds (shows "Analyzing…")
3. **Open Editor** — Click "Open Editor" on the document card
4. **Edit text** — Select tool → click any highlighted text → edit in Properties panel
5. **Add branding** — Click "Header/Footer" in left toolbar → configure header & footer
6. **Manage pages** — Click "Pages" icon to see thumbnails and navigate
7. **Export** — Click "Export PDF" → download the final PDF

## Project Structure

```
pdf_remove_labeling/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app
│   │   ├── core/config.py             # Settings
│   │   ├── core/database.py           # SQLite/SQLAlchemy
│   │   ├── models/document.py         # DB models
│   │   ├── schemas/document.py        # Pydantic schemas
│   │   ├── api/
│   │   │   ├── documents.py           # Upload, list, delete, edits
│   │   │   ├── pages.py               # Page rendering, thumbnails
│   │   │   ├── elements.py            # Text/image/link elements
│   │   │   ├── branding.py            # Branding profiles
│   │   │   └── export.py              # PDF export + download
│   │   └── services/
│   │       ├── pdf_analyzer.py        # PyMuPDF text/image extraction
│   │       └── export_engine.py       # PDF modification + export
│   ├── storage/
│   │   ├── uploads/                   # Uploaded PDFs
│   │   ├── exports/                   # Exported PDFs
│   │   ├── thumbnails/                # Page thumbnails
│   │   └── logos/                     # Brand logos
│   └── requirements.txt
├── frontend/
│   ├── app/
│   │   ├── page.tsx                   # Dashboard
│   │   └── editor/[id]/page.tsx       # Editor workspace
│   ├── components/
│   │   ├── dashboard/                 # Upload zone, document cards
│   │   └── editor/                    # Editor layout, PDF viewer, panels
│   ├── services/api.ts                # Typed API client
│   ├── store/editor-store.ts          # Zustand state management
│   └── types/document.ts              # TypeScript types
├── start.bat                          # Windows launcher
├── start.sh                           # Unix/Mac launcher
└── install.bat                        # Dependency installer
```

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/documents` | Upload PDF |
| GET | `/api/documents` | List all documents |
| GET | `/api/documents/{id}` | Get document details |
| DELETE | `/api/documents/{id}` | Delete document |
| GET | `/api/documents/{id}/pages` | Get page metadata |
| GET | `/api/documents/{id}/pages/{n}/render` | Render page as PNG |
| GET | `/api/documents/{id}/pages/{n}/thumbnail` | Get page thumbnail |
| GET | `/api/documents/{id}/elements` | Get text/image/link elements |
| PATCH | `/api/documents/{id}/elements/{eid}` | Update element |
| GET | `/api/documents/{id}/links` | Get all hyperlinks |
| POST | `/api/documents/{id}/edits` | Save an edit operation |
| GET | `/api/documents/{id}/edits` | Get all saved edits |
| DELETE | `/api/documents/{id}/edits` | Clear all edits |
| POST | `/api/documents/{id}/export` | Generate final PDF |
| GET | `/api/documents/{id}/download/{file}` | Download exported PDF |
| POST | `/api/branding` | Create branding profile |
| GET | `/api/branding` | List branding profiles |

## Edit Operations

The platform uses an **operation log model**. The original PDF is never modified. 
Edits are stored as JSON operations and applied during export.

```json
{ "operation": "text_edit",    "page_number": 1, "data": {"bbox": [...], "new_text": "...", "font_size": 12, "color": "#000000"} }
{ "operation": "delete_element","page_number": 1, "data": {"bbox": [...]} }
{ "operation": "image_replace", "page_number": 2, "data": {"bbox": [...], "image_base64": "data:..."} }
{ "operation": "add_text",      "page_number": 1, "data": {"bbox": [...], "text": "..."} }
```

## Production Deployment

Build Next.js as static files, served by FastAPI:

```bash
cd frontend && npm run build
# (configure output: 'export' in next.config.ts for static export)
cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Switch to PostgreSQL:
```env
DATABASE_URL=postgresql://user:pass@localhost/pdf_platform
```
