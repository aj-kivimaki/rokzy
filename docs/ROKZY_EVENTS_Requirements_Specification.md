# ROKZY EVENTS – Website Requirements Specification

**Version:** 1.0  
**Date:** 26 November 2026  
**Company website target launch:** 1 January 2027  
**Expanded event website target launch:** 1 February 2027

## 1. Project objective

Build a modern, minimalist, responsive website for ROKZY EVENTS. The website introduces the company, presents its events and services, and provides a contact channel. It is bilingual (Finnish and English) and uses one `.com` domain. The company website and the later expanded event website are part of the same website and React application.

## 2. Visual identity

Based on the five-page design draft supplied by the client:
- Black background, white main text and dark rose/burgundy accent.
- Helvetica, with Arial/sans-serif fallbacks.
- Minimalist, dark and elegant style.
- The company logo is a central visual element.
- Social icons are white on transparent backgrounds, without white tiles; hover state uses the rose accent.
- Finnish slogan: **“ROKZY EVENTS – Tapahtumia, jotka tuntuu.”**
- The English slogan will be supplied by the client.

## 3. Site structure

| Page | Finnish URL | English URL |
|---|---|---|
| Home | `/fi` | `/en` |
| Events | `/fi/tapahtumat` | `/en/events` |
| Services | `/fi/palvelut` | `/en/services` |
| Company | `/fi/yritys` | `/en/company` |
| Contact | `/fi/yhteydenotto` | `/en/contact` |
| Privacy notice | `/fi/tietosuoja` | `/en/privacy` |

Individual event and service pages use nested URLs.

### 3.1 Home page
- Large, centred company logo and slogan.
- No additional content sections.
- Navigation and social links in a fixed footer at the bottom of the viewport.

### 3.2 Events
- Two tabs: Upcoming events and Past events.
- Upcoming events selected by default.
- Upcoming events sorted chronologically, nearest first.
- Past events automatically appear in the archive based on their dates.
- Event cards contain an image and event name; the whole card is clickable.
- For the January release, the first event detail page is a teaser with the event name, image and short introductory text. The expanded event website is planned for February.

### 3.3 Services
- Image cards, ordered as defined by the client.
- Each card contains an image and service name; the whole card is clickable.
- First service: **Live & Lauteet**.
- Live & Lauteet is a private live-music experience combining sauna, the tranquillity of nature and acoustic live music. It takes place at a private cabin area in Joutsa, Finland, and suits groups of friends, work communities and staff recreation days.
- CTA: **“Enquire and book”** (Finnish: “Tiedustele ja varaa”). It links to the contact page and preselects `Live & Lauteet` as the subject. Visitors can change the subject.

### 3.4 Company
- Introduce ROKZY EVENTS and its founder, Reetta Karppinen.
- The company description is based on the client's supplied copy: an event-industry company developing its own event concepts and producing services related to events, experiences and event production.
- Use the founder portrait supplied by the client.
- Do not invent references, services or company claims.

### 3.5 Contact
Form fields:

| Field | Required |
|---|---|
| Name | Yes |
| Email | Yes |
| Phone | No |
| Subject | Yes |
| Message | Yes |

Initial subject options:
- Live & Lauteet
- General enquiry
- Other service enquiry

The client confirms the final options. The Live & Lauteet page preselects that subject, but the visitor can change it. Show an accessible success message after submission.

### 3.6 Privacy notice
- Separate Finnish and English pages.
- Prepare an initial draft for company review and approval.
- Show a short privacy notice and a link to the full notice next to the contact form.

## 4. Navigation

### Desktop
A fixed footer appears on all pages and contains a small logo, navigation links, social icons and language switcher. The home page uses a larger main logo.

### Mobile
A fixed bottom bar contains the logo, social icons and hamburger button. The hamburger opens a compact dropdown above the bar, not a full-screen overlay. The menu contains the site links and language switcher. The bar must not cover content; provide adequate bottom spacing and touch target sizes.

## 5. Languages and language selection

- Finnish routes use `/fi/...`; English routes use `/en/...`.
- At `/`, check the saved language in `localStorage` first, then the browser language.
- Finnish browser language redirects to `/fi`; English to `/en`; all other languages fall back to `/fi`.
- Save the visitor's manual language choice in `localStorage`.
- Preserve the current page when an equivalent route exists in the other language; otherwise go to that language's home page.
- The client supplies all copy in Finnish and English.

## 6. User experience and media

- Subtle fade transition between pages.
- Respect `prefers-reduced-motion`.
- Subtle image zoom and rose accent on card hover; do not rely on hover for mobile.
- Card images use 16:9 ratio and `object-fit: cover`; allow per-image cropping adjustments.
- Optimise images to WebP or another suitable modern format and use responsive sizes.
- Lazy-load images lower on the page, but not essential above-the-fold imagery.
- The client supplies logos, images and other visual assets.

## 7. Contact form emails

The form is received through Netlify Forms.

On submission:
1. The company receives an email notification.
2. The sender receives an automatic confirmation email.
3. The company notification subject is based on the selected form subject.
4. The sender confirmation includes the complete submitted message and selected subject.

Confirmation copy:

> Thank you for contacting us. We have received your message and will get back to you as soon as possible.

The email also includes the ROKZY EVENTS logo and slogan. Its main content uses a traditional light background; the footer is dark, with the logo and slogan in the brand's rose colour.

Netlify Forms alone does not provide the required custom sender confirmation. A Netlify Function and external email service are required.

## 8. Privacy and spam protection

- No third-party marketing trackers or advertising pixels in the first release.
- Use Netlify Web Analytics for basic analytics.
- Store language preference in `localStorage`.
- Use Netlify Forms spam protection and a honeypot; no CAPTCHA for ordinary visitors.
- The privacy notice must describe the actual services, form-data handling and personal-data processing.
- Assess cookie-banner requirements against the final implementation and services; do not assume they are unnecessary without checking.

## 9. 404 and SEO

- Custom branded 404 page.
- Finnish 404 links to `/fi`; English 404 links to `/en`.
- Page-specific title and meta description.
- Semantic heading structure.
- `sitemap.xml`, `robots.txt`, `hreflang`, Open Graph and canonical URLs where appropriate.

## 10. Accessibility and browser support

Target **WCAG 2.2 AA**:
- Contrast, keyboard navigation and visible focus.
- Semantic HTML.
- Accessible form labels and errors.
- Image alt text.
- Accessible mobile navigation and adequate touch targets.
- Reduced-motion support.

Support the latest versions of Chrome, Edge, Firefox, Safari, iOS Safari and Android Chrome.

## 11. Analytics and performance

Use Netlify Web Analytics for visitor counts, popular pages, traffic sources and general usage. No marketing pixels or user-profiling tools in the first release.

Performance targets:
- Lighthouse Performance at least 90 on mobile and desktop.
- Consider Core Web Vitals.
- Lazy-load routes and images where appropriate.
- Use responsive images and lightweight CSS/JavaScript.
- Avoid unnecessary dependencies.

The Lighthouse score is a target, not a guarantee in every environment.

## 12. Release acceptance criteria

- All defined pages work in Finnish and English.
- Navigation works on desktop and mobile.
- Contact form accepts submissions and sends required notifications.
- Automatic sender confirmation email works.
- 404 page works.
- Supported browsers work.
- WCAG 2.2 AA is the accessibility target.
- Lighthouse Performance target is at least 90 on mobile and desktop.
- Core user journeys have been tested.
- Responsive layouts work across common screen sizes.

## 13. Release scope

### January 2027
Home, events listing and first teaser, services listing, Live & Lauteet, company, contact, privacy notice, Finnish and English versions, navigation, analytics, SEO and 404.

### February 2027
Expand the event website within the same application and under the same domain.

A CMS, database and user accounts are outside the first release.
