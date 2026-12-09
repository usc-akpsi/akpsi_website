# Alpha Kappa Psi USC Website

A modern, responsive website for Alpha Kappa Psi, USC's professional business fraternity. Built with Next.js 16, TypeScript, and Tailwind CSS 4.

## Tech Stack

- **Framework**: Next.js 16+ (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4
- **Fonts**: Playfair Display (headings) + Outfit (body) via `next/font`
- **Images**: local files in `public/images/`; member photos are served from pre-optimized WebP (see below)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd alphazeta
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build for Production

```bash
npm run build
npm start
```

## Project Structure

```
alphazeta/
├── app/                    # Next.js App Router pages
│   ├── layout.tsx          # Root layout with nav/footer
│   ├── page.tsx            # Home page
│   ├── about/
│   ├── recruitment/
│   ├── careers/
│   └── members/
├── components/
│   ├── navigation/         # Navbar, Footer
│   ├── home/               # Home page sections
│   ├── recruitment/        # Recruitment page sections
│   ├── members/            # Members page sections
│   └── ui/                 # Reusable UI components
├── content/                # All editable site content (JSON, one file per member)
│   ├── members/            # One file per member; an exec role puts them on the board
│   ├── mentors/            # One file per AZ group mentor
│   ├── az-groups/          # One file per AZ group (careers page)
│   ├── recruitment.json    # Semester, form link, deadline, events, FAQ, …
│   ├── settings.json       # Hero/about text, stats, footer, contact info
│   └── home.json, careers.json, companies.json, gallery.json
├── lib/content.ts          # Loads and validates content/ at build time
├── types/                  # TypeScript interfaces
└── public/images/          # Static images (add your own)
```

## Pages

- **Home** (`/`): Hero, About, Company Carousel, Values, Executive Board, Photo Grid, CTA
- **About** (`/about`): Extended about content with values and team
- **Recruitment** (`/recruitment`): Rush timeline, testimonials, FAQ, application CTA
- **Careers** (`/careers`): AZ Groups, career resources, company placements
- **Members** (`/members`): Executive board, active members, alumni spotlight

## Customization

### Editing content

Run `npm run dev` and open **http://localhost:3000/keystatic** to edit members,
mentors, AZ groups, recruitment, page text, logos and the gallery in a form.
Saving writes straight to the files in `content/` and `assets/`; commit them as usual.
Exec members edit the live site at `/keystatic` once GitHub mode is set up:
see [docs/cms-setup.md](docs/cms-setup.md).
A whole pledge class can be pasted in from the Google Form at `/keystatic-import`.

The files can also be edited by hand. `lib/content.ts` reads them at build time and
fails the build naming the file if a required field is missing. Leaving
`applicationFormUrl` or `applicationDeadline` out of `content/recruitment.json`
hides the apply buttons and the countdown; the deadline is Pacific time.

### Colors

Customize colors in `app/globals.css` under `@theme`:
```css
@theme {
  --color-primary: #0a0a0a;
  --color-accent: #3b82f6;
  /* ... */
}
```

## Member Photos

Upload photos through the editor. Originals live in `assets/members/<slug>/` and
`assets/mentors/<slug>/` and are never deployed; `scripts/optimize-photos.mjs`
(run automatically before `dev` and `build`) writes the 400px WebP/JPG and blur
variants the site renders to `public/images/optimized/`, which is gitignored.

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint

## License

Private - Alpha Kappa Psi USC
