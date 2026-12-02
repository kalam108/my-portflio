// =========================================
// Kalam Portfolio - Default Data
// =========================================
// Used automatically whenever Supabase is not configured or unavailable.

window.PORTFOLIO_DATA = {
  skills: [
    { name: "HTML5", level: 85 },
    { name: "CSS3", level: 75 },
    { name: "JavaScript", level: 65 },
    { name: "React", level: 45 },
    { name: "Next.js", level: 40 },
    { name: "Supabase", level: 40 },
    { name: "Flutter / Dart", level: 30 }
  ],

  tools: [
    "VS Code",
    "Git & GitHub",
    "Chrome DevTools",
    "Antigravity",
    "Figma",
    "Android Studio"
  ],

  projects: [
    {
      id: "nanotech",
      title: "NanoTech E-commerce",
      description:
        "An online store for NanoTech, a hardware shop in Itahari. Customers browse products, add them to a cart, and send the list on WhatsApp to ask the price. It has an admin panel for products and stock.",
      categories: ["web"],
      tech: ["React", "Supabase", "WhatsApp"],
      emoji: "🛒",
      bgClass: "img1",
      image: "",
      alt: "NanoTech E-commerce hardware store preview",
      featured: true,
      liveUrl: "",
      liveLabel: "Live Demo →",
      caseStudyUrl: "case-study-nanotech.html"
    },
    {
      id: "visit-nepal",
      title: "Visit Nepal",
      description:
        "A tourism website (BCA mini project) with destinations, category filter, search, a photo gallery popup, and a travel enquiry form with validation.",
      categories: ["web", "college"],
      tech: ["HTML", "CSS", "JavaScript"],
      emoji: "🏔️",
      bgClass: "img2",
      image: "",
      alt: "Visit Nepal tourism mini project preview",
      featured: true,
      liveUrl: "",
      liveLabel: "Live Demo →",
      caseStudyUrl: ""
    },
    {
      id: "web-tech-practicals",
      title: "Web Tech Practicals",
      description:
        "20 lab practicals: forms, tables, CSS box model, navigation menu, JavaScript loops, functions, arrays, DOM and form validation.",
      categories: ["college"],
      tech: ["HTML", "CSS", "JavaScript"],
      emoji: "🧪",
      bgClass: "img3",
      image: "",
      alt: "Web Technology college lab practicals preview",
      featured: false,
      liveUrl: "https://github.com/kalam108",
      liveLabel: "View Code →",
      caseStudyUrl: ""
    },
    {
      id: "flutter-practice-apps",
      title: "Flutter Practice Apps",
      description:
        "Small mobile apps I am building while learning Flutter and Dart, like a counter, a to-do list and a calculator.",
      categories: ["app"],
      tech: ["Flutter", "Dart"],
      emoji: "📱",
      bgClass: "img4",
      image: "",
      alt: "Flutter Practice Apps preview",
      featured: false,
      liveUrl: "",
      liveLabel: "Coming Soon",
      comingSoon: true,
      caseStudyUrl: ""
    }
  ],

  courses: [
    {
      id: "python-sgc",
      name: "Python Programming",
      provider: "Sushma Godawari College",
      type: "College",
      status: "completed",
      progress: 100,
      note: "Basic level",
      certificateUrl: "",
      youtubeUrl: ""
    },
    {
      id: "c-codeit",
      name: "C Programming",
      provider: "Code IT (codeit.com.np)",
      type: "Online",
      status: "completed",
      progress: 100,
      note: "",
      certificateUrl: "",
      youtubeUrl: ""
    },
    {
      id: "python-apna-college",
      name: "Python Programming",
      provider: "Apna College (YouTube)",
      type: "YouTube",
      status: "in-progress",
      progress: 45,
      note: "",
      certificateUrl: "",
      youtubeUrl: "https://www.youtube.com/watch?v=ERCMXc8x7mc"
    }
  ],

  gallery: [
    {
      id: "g1",
      title: "NanoTech Store Build",
      caption: "Hardware catalog & WhatsApp checkout flow",
      category: "Project",
      image: "",
      alt: "NanoTech store build preview"
    },
    {
      id: "g2",
      title: "BCA Lab Practicals",
      caption: "Web Technology & C programming exercises at college",
      category: "College",
      image: "",
      alt: "BCA lab practicals preview"
    },
    {
      id: "g3",
      title: "Visit Nepal UI",
      caption: "Destination cards and interactive gallery popup",
      category: "Web Design",
      image: "",
      alt: "Visit Nepal UI preview"
    },
    {
      id: "g4",
      title: "Flutter Practice",
      caption: "Learning mobile layouts and state with Dart",
      category: "Mobile App",
      image: "",
      alt: "Flutter practice preview"
    },
    {
      id: "g5",
      title: "Itahari Workspace",
      caption: "Building websites and web apps in VS Code",
      category: "Workspace",
      image: "",
      alt: "Itahari coding workspace preview"
    },
    {
      id: "g6",
      title: "College Workshop",
      caption: "Sushma Godawari College coding sessions",
      category: "Campus",
      image: "",
      alt: "College workshop preview"
    }
  ]
};

