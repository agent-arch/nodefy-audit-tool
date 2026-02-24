import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

interface AuditCategory {
  name: string;
  score: number;
  items: AuditItem[];
}

interface AuditItem {
  label: string;
  status: "pass" | "fail" | "warning";
  value: string;
  recommendation?: string;
}

function clamp(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

async function fetchWithTimeout(url: string, ms = 5000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; NodefyAuditBot/1.0; +https://nodefy.nl)",
      },
      redirect: "follow",
    });
    return res;
  } finally {
    clearTimeout(id);
  }
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let { url } = body as { url: string };

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    // Normalize
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
    }

    const origin = parsedUrl.origin;

    // Fetch main page + robots.txt + sitemap in parallel
    const [htmlText, robotsText, sitemapText] = await Promise.all([
      fetchText(url),
      fetchText(`${origin}/robots.txt`),
      fetchText(`${origin}/sitemap.xml`),
    ]);

    if (!htmlText) {
      return NextResponse.json(
        { error: "Could not fetch the website. It may be blocking automated requests or the URL is incorrect." },
        { status: 422 }
      );
    }

    const $ = cheerio.load(htmlText);
    const isHttps = parsedUrl.protocol === "https:";

    // ── SEO ──
    const seoItems: AuditItem[] = [];
    const title = $("title").first().text().trim();
    if (!title) {
      seoItems.push({ label: "Title Tag", status: "fail", value: "Missing", recommendation: "Add a descriptive <title> tag (50-60 characters)." });
    } else if (title.length < 30 || title.length > 65) {
      seoItems.push({ label: "Title Tag", status: "warning", value: `"${title}" (${title.length} chars)`, recommendation: "Ideal title length is 50-60 characters." });
    } else {
      seoItems.push({ label: "Title Tag", status: "pass", value: `"${title}" (${title.length} chars)` });
    }

    const metaDesc = $('meta[name="description"]').attr("content")?.trim() || "";
    if (!metaDesc) {
      seoItems.push({ label: "Meta Description", status: "fail", value: "Missing", recommendation: "Add a meta description (120-160 characters) to improve CTR in search results." });
    } else if (metaDesc.length < 70 || metaDesc.length > 165) {
      seoItems.push({ label: "Meta Description", status: "warning", value: `${metaDesc.length} chars`, recommendation: "Ideal meta description length is 120-160 characters." });
    } else {
      seoItems.push({ label: "Meta Description", status: "pass", value: `${metaDesc.length} chars` });
    }

    const h1s = $("h1");
    if (h1s.length === 0) {
      seoItems.push({ label: "H1 Tag", status: "fail", value: "Missing", recommendation: "Add exactly one H1 tag as the main heading of the page." });
    } else if (h1s.length > 1) {
      seoItems.push({ label: "H1 Tag", status: "warning", value: `${h1s.length} found`, recommendation: "Use only one H1 tag per page for better SEO." });
    } else {
      seoItems.push({ label: "H1 Tag", status: "pass", value: `"${h1s.first().text().trim().substring(0, 60)}"` });
    }

    const imgs = $("img");
    const imgsWithAlt = $("img[alt]").filter((_, el) => ($(el).attr("alt") || "").trim().length > 0);
    const altPct = imgs.length > 0 ? Math.round((imgsWithAlt.length / imgs.length) * 100) : 100;
    if (imgs.length === 0) {
      seoItems.push({ label: "Image Alt Texts", status: "pass", value: "No images found" });
    } else if (altPct === 100) {
      seoItems.push({ label: "Image Alt Texts", status: "pass", value: `All ${imgs.length} images have alt text` });
    } else if (altPct >= 50) {
      seoItems.push({ label: "Image Alt Texts", status: "warning", value: `${altPct}% (${imgsWithAlt.length}/${imgs.length})`, recommendation: "Add descriptive alt text to all images for accessibility and SEO." });
    } else {
      seoItems.push({ label: "Image Alt Texts", status: "fail", value: `${altPct}% (${imgsWithAlt.length}/${imgs.length})`, recommendation: "Most images are missing alt text. This hurts SEO and accessibility." });
    }

    const canonical = $('link[rel="canonical"]').attr("href");
    seoItems.push(canonical
      ? { label: "Canonical URL", status: "pass", value: canonical }
      : { label: "Canonical URL", status: "warning", value: "Missing", recommendation: "Add a canonical URL to prevent duplicate content issues." }
    );

    const hasRobots = robotsText !== null && robotsText.length > 0;
    seoItems.push(hasRobots
      ? { label: "Robots.txt", status: "pass", value: "Found" }
      : { label: "Robots.txt", status: "warning", value: "Missing", recommendation: "Add a robots.txt file to guide search engine crawlers." }
    );

    const hasSitemap = (sitemapText !== null && sitemapText.includes("<urlset")) || (robotsText?.toLowerCase().includes("sitemap:") ?? false);
    seoItems.push(hasSitemap
      ? { label: "XML Sitemap", status: "pass", value: "Found" }
      : { label: "XML Sitemap", status: "warning", value: "Missing", recommendation: "Add an XML sitemap to help search engines discover your pages." }
    );

    seoItems.push(isHttps
      ? { label: "HTTPS", status: "pass", value: "Enabled" }
      : { label: "HTTPS", status: "fail", value: "Not enabled", recommendation: "Switch to HTTPS. It's a ranking factor and builds trust." }
    );

    const seoScore = clamp(seoItems.reduce((s, i) => s + (i.status === "pass" ? 100 / seoItems.length : i.status === "warning" ? 50 / seoItems.length : 0), 0));

    // ── Social Media ──
    const socialItems: AuditItem[] = [];
    const ogTitle = $('meta[property="og:title"]').attr("content");
    const ogDesc = $('meta[property="og:description"]').attr("content");
    const ogImg = $('meta[property="og:image"]').attr("content");
    socialItems.push(ogTitle
      ? { label: "Open Graph Title", status: "pass", value: ogTitle.substring(0, 80) }
      : { label: "Open Graph Title", status: "fail", value: "Missing", recommendation: "Add og:title for better social media sharing." }
    );
    socialItems.push(ogDesc
      ? { label: "Open Graph Description", status: "pass", value: `${ogDesc.length} chars` }
      : { label: "Open Graph Description", status: "fail", value: "Missing", recommendation: "Add og:description for social media previews." }
    );
    socialItems.push(ogImg
      ? { label: "Open Graph Image", status: "pass", value: "Present" }
      : { label: "Open Graph Image", status: "fail", value: "Missing", recommendation: "Add og:image (1200x630px recommended) for social media shares." }
    );

    const twCard = $('meta[name="twitter:card"]').attr("content") || $('meta[property="twitter:card"]').attr("content");
    socialItems.push(twCard
      ? { label: "Twitter Card", status: "pass", value: twCard }
      : { label: "Twitter Card", status: "warning", value: "Missing", recommendation: "Add Twitter Card meta tags for better Twitter sharing." }
    );

    // Detect social links
    const socialPatterns = [
      { name: "Facebook", pattern: /facebook\.com|fb\.com/i },
      { name: "Instagram", pattern: /instagram\.com/i },
      { name: "Twitter/X", pattern: /twitter\.com|x\.com/i },
      { name: "LinkedIn", pattern: /linkedin\.com/i },
      { name: "YouTube", pattern: /youtube\.com|youtu\.be/i },
      { name: "TikTok", pattern: /tiktok\.com/i },
    ];
    const foundSocials: string[] = [];
    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") || "";
      for (const sp of socialPatterns) {
        if (sp.pattern.test(href) && !foundSocials.includes(sp.name)) {
          foundSocials.push(sp.name);
        }
      }
    });
    socialItems.push(foundSocials.length > 0
      ? { label: "Social Links", status: "pass", value: foundSocials.join(", ") }
      : { label: "Social Links", status: "warning", value: "None found", recommendation: "Add links to your social media profiles." }
    );

    const socialScore = clamp(socialItems.reduce((s, i) => s + (i.status === "pass" ? 100 / socialItems.length : i.status === "warning" ? 50 / socialItems.length : 0), 0));

    // ── Tech Stack ──
    const techItems: AuditItem[] = [];
    const htmlStr = htmlText;

    const hasGA4 = /gtag.*G-[A-Z0-9]+/i.test(htmlStr) || /googletagmanager.*gtag/i.test(htmlStr);
    const hasUA = /UA-\d+-\d+/i.test(htmlStr);
    const hasGTM = /googletagmanager\.com\/gtm\.js/i.test(htmlStr) || /GTM-[A-Z0-9]+/i.test(htmlStr);

    if (hasGA4) {
      techItems.push({ label: "Google Analytics 4", status: "pass", value: "Detected" });
    } else if (hasUA) {
      techItems.push({ label: "Google Analytics", status: "warning", value: "Universal Analytics (legacy)", recommendation: "Upgrade to GA4 — Universal Analytics is deprecated." });
    } else {
      techItems.push({ label: "Google Analytics", status: "fail", value: "Not detected", recommendation: "Install Google Analytics 4 to track website performance." });
    }

    techItems.push(hasGTM
      ? { label: "Google Tag Manager", status: "pass", value: "Detected" }
      : { label: "Google Tag Manager", status: "warning", value: "Not detected", recommendation: "Consider using GTM for easier tag management." }
    );

    // CMS detection
    const cmsSignals: string[] = [];
    if (/wp-content|wp-includes|wordpress/i.test(htmlStr)) cmsSignals.push("WordPress");
    if (/shopify/i.test(htmlStr) || $('meta[name="shopify-checkout-api-token"]').length) cmsSignals.push("Shopify");
    if (/wix\.com/i.test(htmlStr)) cmsSignals.push("Wix");
    if (/squarespace/i.test(htmlStr)) cmsSignals.push("Squarespace");
    if (/webflow/i.test(htmlStr)) cmsSignals.push("Webflow");
    if (/__next/i.test(htmlStr) || $('script[src*="_next"]').length) cmsSignals.push("Next.js");
    if (/nuxt/i.test(htmlStr)) cmsSignals.push("Nuxt.js");

    techItems.push({
      label: "CMS / Framework",
      status: cmsSignals.length > 0 ? "pass" : "warning",
      value: cmsSignals.length > 0 ? cmsSignals.join(", ") : "Not detected",
    });

    const techScore = clamp(techItems.reduce((s, i) => s + (i.status === "pass" ? 100 / techItems.length : i.status === "warning" ? 50 / techItems.length : 0), 0));

    // ── Ads Readiness ──
    const adsItems: AuditItem[] = [];
    const hasMetaPixel = /fbq\s*\(|facebook\.net\/en_US\/fbevents/i.test(htmlStr) || /connect\.facebook\.net/i.test(htmlStr);
    adsItems.push(hasMetaPixel
      ? { label: "Meta Pixel", status: "pass", value: "Detected" }
      : { label: "Meta Pixel", status: "warning", value: "Not detected", recommendation: "Install Meta Pixel to track conversions from Facebook/Instagram ads." }
    );

    const hasGoogleAds = /googleads\.g\.doubleclick\.net|google_conversion_id|gtag.*AW-/i.test(htmlStr);
    adsItems.push(hasGoogleAds
      ? { label: "Google Ads Tag", status: "pass", value: "Detected" }
      : { label: "Google Ads Tag", status: "warning", value: "Not detected", recommendation: "Install Google Ads conversion tracking to measure ad performance." }
    );

    const hasLinkedInInsight = /snap\.licdn\.com|linkedin\.com\/px/i.test(htmlStr);
    adsItems.push(hasLinkedInInsight
      ? { label: "LinkedIn Insight Tag", status: "pass", value: "Detected" }
      : { label: "LinkedIn Insight Tag", status: "warning", value: "Not detected", recommendation: "Consider LinkedIn Insight Tag if running B2B campaigns." }
    );

    const adsScore = clamp(adsItems.reduce((s, i) => s + (i.status === "pass" ? 100 / adsItems.length : i.status === "warning" ? 50 / adsItems.length : 0), 0));

    // ── Content Quality ──
    const contentItems: AuditItem[] = [];
    const bodyText = $("body").text().replace(/\s+/g, " ").trim();
    const wordCount = bodyText.split(/\s+/).filter(Boolean).length;

    if (wordCount < 300) {
      contentItems.push({ label: "Word Count", status: "fail", value: `${wordCount} words`, recommendation: "Pages with less than 300 words may struggle to rank. Add more valuable content." });
    } else if (wordCount < 600) {
      contentItems.push({ label: "Word Count", status: "warning", value: `${wordCount} words`, recommendation: "Consider expanding content to 600+ words for better rankings." });
    } else {
      contentItems.push({ label: "Word Count", status: "pass", value: `${wordCount} words` });
    }

    const headings = $("h1, h2, h3, h4, h5, h6");
    const headingCount = headings.length;
    contentItems.push(headingCount >= 3
      ? { label: "Heading Structure", status: "pass", value: `${headingCount} headings found` }
      : headingCount > 0
        ? { label: "Heading Structure", status: "warning", value: `Only ${headingCount} heading(s)`, recommendation: "Use more headings (H2, H3) to structure your content." }
        : { label: "Heading Structure", status: "fail", value: "No headings", recommendation: "Add headings to structure your content for readers and search engines." }
    );

    const internalLinks = $("a[href]").filter((_, el) => {
      const h = $(el).attr("href") || "";
      return h.startsWith("/") || h.includes(parsedUrl.hostname);
    }).length;
    const externalLinks = $("a[href]").filter((_, el) => {
      const h = $(el).attr("href") || "";
      return h.startsWith("http") && !h.includes(parsedUrl.hostname);
    }).length;
    contentItems.push({ label: "Internal Links", status: internalLinks > 0 ? "pass" : "warning", value: `${internalLinks} found`, recommendation: internalLinks === 0 ? "Add internal links to improve site navigation and SEO." : undefined });
    contentItems.push({ label: "External Links", status: "pass", value: `${externalLinks} found` });

    const contentScore = clamp(contentItems.reduce((s, i) => s + (i.status === "pass" ? 100 / contentItems.length : i.status === "warning" ? 50 / contentItems.length : 0), 0));

    // ── Mobile ──
    const mobileItems: AuditItem[] = [];
    const viewport = $('meta[name="viewport"]').attr("content");
    mobileItems.push(viewport
      ? { label: "Viewport Meta Tag", status: "pass", value: viewport.substring(0, 80) }
      : { label: "Viewport Meta Tag", status: "fail", value: "Missing", recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> for mobile support.' }
    );

    const hasMediaQueries = /@media/i.test(htmlStr);
    mobileItems.push(hasMediaQueries
      ? { label: "Responsive CSS", status: "pass", value: "Media queries detected in inline styles" }
      : { label: "Responsive CSS", status: "warning", value: "No inline media queries detected", recommendation: "Ensure your CSS uses media queries for responsive design (may be in external stylesheets)." }
    );

    const mobileScore = clamp(mobileItems.reduce((s, i) => s + (i.status === "pass" ? 100 / mobileItems.length : i.status === "warning" ? 50 / mobileItems.length : 0), 0));

    // ── Overall ──
    const categories: AuditCategory[] = [
      { name: "SEO", score: seoScore, items: seoItems },
      { name: "Social Media", score: socialScore, items: socialItems },
      { name: "Tech Stack", score: techScore, items: techItems },
      { name: "Ads Readiness", score: adsScore, items: adsItems },
      { name: "Content Quality", score: contentScore, items: contentItems },
      { name: "Mobile Friendliness", score: mobileScore, items: mobileItems },
    ];

    const overallScore = clamp(Math.round(categories.reduce((s, c) => s + c.score, 0) / categories.length));

    return NextResponse.json({
      url: parsedUrl.href,
      overallScore,
      categories,
      scannedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Audit error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred during the audit." },
      { status: 500 }
    );
  }
}
