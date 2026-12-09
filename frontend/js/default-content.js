// =========================================
// Default Portfolio Content Fallback
// Used if /api/content fails or returns no profile and localStorage cache is empty.
// =========================================

export const DEFAULT_CONTENT = {
  profile: {
    name: "Kalam Kumar Chaudhary",
    roles: ["Web Developer", "BCA Student", "Flutter Learner", "Software Developer"],
    intro:
      "A BCA student from Itahari, Nepal, who loves building practical websites and is learning to make mobile apps with Flutter.",
    about:
      "I am Kalam, a Bachelor of Computer Application (BCA) 3rd Semester student. I enjoy turning ideas into real websites that people and local businesses can use every day. I started with HTML and CSS, learned JavaScript, and built an online store for NanoTech, a local hardware shop in Itahari.\n\nRight now I am learning Flutter and Dart to build mobile apps while sharpening my React, Next.js, and Supabase skills. My goal is to become a reliable full-stack web and app developer.",
    photo_url: "images/kalam.jpg",
    course_label: "BCA, 3rd Semester",
    location: "Itahari, Nepal",
    interest: "Web & App Development",
    languages: "Nepali, Tharu, English",
    email: "kalamchy88@gmail.com",
    phone: "",
    whatsapp: "",
    github_url: "https://github.com/kalam108",
    linkedin_url: "",
    facebook_url: "",
    youtube_url: "",
    cv_url: "",
    tools: [
      "VS Code",
      "Git & GitHub",
      "Chrome DevTools",
      "Antigravity",
      "Figma",
      "Android Studio",
      "Linux",
      "Docker"
    ],
    hobbies: [
      "Yoga & Exercise",
      "Study",
      "Spiritual",
      "Music: Flute / Guitar / Drum / Kartal / Harmonium",
      "Listening: Songs / Bhajans / Satsang",
      "Learning new things",
      "Dance",
      "Coding",
      "Full-stack software development"
    ],
    other_skills: [
      "Electrician: Level 1 / Level 2",
      "AC & Fridge repair",
      "Tailoring: Sewing clothes"
    ],
    experience: [
      "Chemistry Lab Assistant: Sushma Godawari College / Part-time / 3 years",
      "Website Development: Freelance — NanoTech e-commerce",
      "Office Support Staff: Sushma Godawari College / Exam section & Library / 3 years"
    ],
    practicals_count: 20
  },
  skills: [
    { name: "HTML5", level: 85 },
    { name: "CSS3", level: 75 },
    { name: "JavaScript", level: 65 },
    { name: "React", level: 45 },
    { name: "Next.js", level: 40 },
    { name: "Supabase", level: 40 },
    { name: "Flutter / Dart", level: 30 }
  ],
  education: [
    {
      title: "BCA",
      detail: "3rd Semester",
      institution: "Sushma Godawari College, Itahari",
      note: "National College of Integrated Studies, Janakpur (Rajarshi Janak University)",
      years: "2081 B.S. – Present"
    },
    {
      title: "+2",
      detail: "",
      institution: "Shree Sarada Secondary School",
      note: "",
      years: "2075 B.S."
    },
    {
      title: "SEE",
      detail: "",
      institution: "Divine Temple Eng. School",
      note: "",
      years: "2073 B.S."
    }
  ],
  courses: [
    {
      title: "Python Programming",
      provider: "Sushma Godawari College",
      source: "college",
      status: "completed",
      progress: 100,
      note: "Basic level",
      certificate_url: "",
      youtube_url: ""
    },
    {
      title: "C Programming",
      provider: "Code IT (codeit.com.np)",
      source: "online",
      status: "completed",
      progress: 100,
      note: "",
      certificate_url: "",
      youtube_url: ""
    },
    {
      title: "Python Programming",
      provider: "Apna College (YouTube)",
      source: "youtube",
      status: "in_progress",
      progress: 0,
      note: "",
      certificate_url: "",
      youtube_url: ""
    }
  ],
  projects: [
    {
      title: "NanoTech E-commerce",
      description:
        "An online store for NanoTech, a hardware shop in Itahari. Customers browse products, add them to a cart, and send the list on WhatsApp to ask the price. It has an admin panel for products and stock.",
      category: "web",
      icon: "🛒",
      color: "#fde68a",
      image_url: "",
      tech: ["React", "Supabase", "WhatsApp"],
      link_url: "",
      link_label: "Visit Site →",
      featured: true,
      case_study_slug: "nanotech"
    },
    {
      title: "Visit Nepal",
      description:
        "A tourism website (BCA mini project) with destinations, category filter, search, a photo gallery popup, and a travel enquiry form with validation.",
      category: "web college",
      icon: "🏔️",
      color: "#bae6fd",
      image_url: "",
      tech: ["HTML", "CSS", "JavaScript"],
      link_url: "",
      link_label: "Visit Site →",
      featured: true,
      case_study_slug: ""
    },
    {
      title: "Web Tech Practicals",
      description:
        "20 lab practicals: forms, tables, CSS box model, navigation menu, JavaScript loops, functions, arrays, DOM and form validation.",
      category: "college",
      icon: "🧪",
      color: "#bbf7d0",
      image_url: "",
      tech: ["HTML", "CSS", "JavaScript"],
      link_url: "https://github.com/kalam108",
      link_label: "View Code →",
      featured: false,
      case_study_slug: ""
    },
    {
      title: "Flutter Practice Apps",
      description:
        "Small mobile apps I am building while learning Flutter and Dart, like a counter, a to-do list and a calculator.",
      category: "app",
      icon: "📱",
      color: "#fbcfe8",
      image_url: "",
      tech: ["Flutter", "Dart"],
      link_url: "",
      link_label: "Coming Soon",
      featured: false,
      case_study_slug: ""
    }
  ],
  caseStudies: [
    {
      slug: "nanotech",
      title: "NanoTech E-commerce",
      tag: "Web",
      lead:
        "A price-enquiry hardware store built for a local shop in Itahari where customers send their cart directly on WhatsApp.",
      client: "NanoTech, Itahari",
      site_type: "Hardware e-commerce",
      built_with: "React, Supabase, Vercel",
      live_url: "",
      cover_url: "",
      problem:
        "NanoTech, a hardware shop in Itahari, wanted its products online. Prices change with the market, so the shop wanted customers to ask for the price directly instead of seeing it on the site.",
      features:
        "Products without prices: Customers browse products and details; the price is told directly.\nCart to WhatsApp: The cart sends the list of items on WhatsApp to ask for the price.\nAdmin panel: Add, edit and delete products with photos uploaded from the phone.\nStock tracking: Stock coming in, units sold and low-stock alerts.",
      challenges: "",
      before_url: "",
      after_url: "",
      result: ""
    }
  ],
  gallery: []
};

