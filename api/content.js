// GET /api/content  →  everything the public website shows (published rows only).
const { db, send, handler } = require("./_lib");

const ORDER = "order=sort.asc,created_at.asc";

module.exports = handler(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });

  const [profile, skills, education, courses, projects, caseStudies, gallery] = await Promise.all([
    db("profile?select=name,roles,intro,about,photo_url,course_label,location,interest,languages,email,phone,whatsapp,github_url,linkedin_url,facebook_url,youtube_url,cv_url,tools,hobbies,other_skills,experience,practicals_count&published=is.true&id=eq.1"),
    db(`skills?select=id,name,level&published=is.true&${ORDER}`),
    db(`education?select=id,title,detail,institution,note,years&published=is.true&${ORDER}`),
    db(`courses?select=id,title,provider,source,status,progress,note,certificate_url,youtube_url&published=is.true&${ORDER}`),
    db(`projects?select=id,title,description,category,icon,color,image_url,tech,link_url,link_label,featured,case_study_slug&published=is.true&${ORDER}`),
    db(`case_studies?select=slug,title,tag,lead,client,site_type,built_with,live_url,cover_url,problem,features,challenges,before_url,after_url,result&published=is.true&${ORDER}`),
    db(`gallery?select=id,image_url,caption&published=is.true&${ORDER}`),
  ]);

  // Only link case studies that are actually published
  const published = new Set(caseStudies.map((c) => c.slug));
  for (const p of projects) if (!published.has(p.case_study_slug)) p.case_study_slug = "";

  send(
    res,
    200,
    { profile: profile[0] || null, skills, education, courses, projects, caseStudies, gallery },
    // Vercel may keep this for 60 s; the service worker never caches /api
    { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" }
  );
});
