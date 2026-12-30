export type Locale = "en" | "bn";

export interface Dictionary {
  brand: string;
  tagline: string;
  noPaymentsRule: string;
  nav: {
    home: string;
    stays: string;
    myStay: string;
    mess: string;
    veg: string;
    books: string;
    owner: string;
    partner: string;
    verifier: string;
    admin: string;
    account: string;
    legal: string;
  };
  hero: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    findStays: string;
    postStay: string;
    trustNote: string;
  };
  stays: {
    title: string;
    subtitle: string;
    trueMonthlyCost: string;
    seeRoomBeforePay: string;
    compare: string;
    shareParents: string;
    filters: string;
    mapView: string;
    listView: string;
    noReligionCaste: string;
    visualSafetyNote: string;
  };
  mess: {
    title: string;
    subtitle: string;
    mealRateFormula: string;
    cutoffNote: string;
    closeMonth: string;
  };
  veg: {
    title: string;
    subtitle: string;
    cutoffNote: string;
    minOrderNote: string;
    deliveryFeeNote: string;
    placeOrder: string;
  };
  books: {
    title: string;
    subtitle: string;
    originalOnlyNote: string;
    priceGuide: string;
    wantedList: string;
    listBook: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    confirm: string;
    report: string;
    sponsored: string;
    monthly: string;
    deposit: string;
    brokerFee: string;
    free: string;
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    brand: "CampusNest",
    tagline: "Checked stays, mess life, fresh vegetables & old books near campus",
    noPaymentsRule: "No payments in the app — pay rent, vegetables & books directly by UPI or cash.",
    nav: {
      home: "Home",
      stays: "Stays",
      myStay: "My Stay",
      mess: "Mess",
      veg: "Vegetables",
      books: "Books",
      owner: "Owner",
      partner: "Partner",
      verifier: "Verifier",
      admin: "Admin",
      account: "Account",
      legal: "Legal & Rules"
    },
    hero: {
      title: "Find a checked mess or PG near college — with the true monthly cost.",
      subtitle:
        "No fake listings. No hidden bills. Manage daily mess meals, order morning market vegetables before 9 pm, and buy or sell original semester books.",
      searchPlaceholder: "Search area (8B, Sulekha, Selimpur)...",
      findStays: "Search stays",
      postStay: "List a stay",
      trustNote: "Starting in Jadavpur University area, Kolkata · English & Bengali"
    },
    stays: {
      title: "Checked stays near campus",
      subtitle: "Compare true monthly cost including electricity, Wi-Fi, meals and commute.",
      trueMonthlyCost: "True monthly cost",
      seeRoomBeforePay: "See the room before you pay",
      compare: "Compare",
      shareParents: "Share with parents",
      filters: "Filters",
      mapView: "Map view",
      listView: "List view",
      noReligionCaste: "No religion or caste filters. Everyone deserves fair housing.",
      visualSafetyNote: "L3 safety check is visual only, not a structural safety certificate."
    },
    mess: {
      title: "Mess meal & expense accounts",
      subtitle: "Daily meal marks, shared market bills, and one-tap month-end dues.",
      mealRateFormula: "Meal rate = total market spending ÷ total meals",
      cutoffNote: "Mark tomorrow’s meals by 10 pm IST. After that only the mess manager can edit.",
      closeMonth: "Close month & lock dues"
    },
    veg: {
      title: "Morning market vegetables",
      subtitle: "Admin posts daily prices → order before 9 pm → delivered 7 to 9 am.",
      cutoffNote: "Orders lock at 9:00 pm IST. Changes or cancellations allowed only before 9 pm.",
      minOrderNote: "Minimum order ₹150",
      deliveryFeeNote: "₹10 delivery fee per bag paid directly to partner",
      placeOrder: "Place order"
    },
    books: {
      title: "Old-book exchange",
      subtitle: "Buy, reserve or pass on original printed textbooks by course and semester.",
      originalOnlyNote: "Only original printed books. No photocopies, pirated copies, PDFs or library books.",
      priceGuide: "Price guide: Like new 60% · Good 45% · Fair 30% of MRP (never above MRP)",
      wantedList: "Wanted books",
      listBook: "List a book"
    },
    common: {
      loading: "Loading...",
      save: "Save",
      cancel: "Cancel",
      confirm: "Confirm",
      report: "Report",
      sponsored: "Sponsored",
      monthly: "/month",
      deposit: "Deposit",
      brokerFee: "Broker fee",
      free: "Free"
    }
  },
  bn: {
    brand: "ক্যাম্পাসনেস্ট",
    tagline: "কলেজের কাছে যাচাইকৃত মেস/পিজি, মেস হিসাব, তাজা সবজি ও পুরোনো বই",
    noPaymentsRule: "অ্যাপে কোনো পেমেন্ট নেওয়া হয় না — ভাড়া, সবজি ও বই সরাসরি UPI বা নগদে পরিশোধ করুন।",
    nav: {
      home: "হোম",
      stays: "থাকার জায়গা",
      myStay: "আমার বাসা",
      mess: "মেস হিসাব",
      veg: "সবজি বাজার",
      books: "পুরোনো বই",
      owner: "মালিক",
      partner: "ডেলিভারি",
      verifier: "ভেরিফায়ার",
      admin: "অ্যাডমিন",
      account: "অ্যাকাউন্ট",
      legal: "নিয়ম ও আইন"
    },
    hero: {
      title: "কলেজের কাছে যাচাইকৃত মেস বা পিজি খুঁজুন — আসল মাসিক খরচসহ।",
      subtitle:
        "কোনো ভুয়া বিজ্ঞাপন নয়, কোনো লুকানো খরচ নয়। প্রতিদিনের মিল হিসাব রাখুন, রাত ৯টার আগে সকালের সবজি অর্ডার করুন এবং সেমিস্টারের আসল বই কেনাবেচা করুন।",
      searchPlaceholder: "এলাকা খুঁজুন (৮বি, সুলেখা, সেলিমপুর)...",
      findStays: "বাসা খুঁজুন",
      postStay: "বাসা যোগ করুন",
      trustNote: "যাদবপুর বিশ্ববিদ্যালয় এলাকায় শুরু · বাংলা ও ইংরেজি"
    },
    stays: {
      title: "ক্যাম্পাসের কাছে যাচাইকৃত বাসা",
      subtitle: "বিদ্যুৎ, ওয়াই-ফাই, খাবার ও যাতায়াতসহ আসল মাসিক খরচ তুলনা করুন।",
      trueMonthlyCost: "আসল মাসিক খরচ",
      seeRoomBeforePay: "টাকা দেওয়ার আগে ঘর দেখে নিন",
      compare: "তুলনা করুন",
      shareParents: "অভিভাবককে পাঠান",
      filters: "ফিল্টার",
      mapView: "ম্যাপ",
      listView: "তালিকা",
      noReligionCaste: "কোনো ধর্ম বা জাতিগত ফিল্টার নেই।",
      visualSafetyNote: "L3 যাচাই শুধু দৃশ্যমান নিরাপত্তা পরীক্ষা — কাঠামোগত সনদ নয়।"
    },
    mess: {
      title: "মেস মিল ও বাজার হিসাব",
      subtitle: "প্রতিদিনের মিল, বাজারের খরচ ও এক ক্লিকে মাসের বাকি হিসাব।",
      mealRateFormula: "মিল রেট = মোট বাজার খরচ ÷ মোট মিল",
      cutoffNote: "আগামীকালের মিল রাত ১০টার আগে দিন। এরপর শুধু মেস ম্যানেজার পরিবর্তন করতে পারবেন।",
      closeMonth: "মাস বন্ধ ও হিসাব লক করুন"
    },
    veg: {
      title: "সকালের তাজা সবজি বাজার",
      subtitle: "অ্যাডমিন প্রতিদিনের দাম দেয় → রাত ৯টার আগে অর্ডার → সকাল ৭–৯টায় ডেলিভারি।",
      cutoffNote: "রাত ৯:০০ টায় অর্ডার লক হয়। এর পরে পরিবর্তন বা বাতিল করা যাবে না।",
      minOrderNote: "ন্যূনতম অর্ডার ₹১৫০",
      deliveryFeeNote: "ব্যাগপ্রতি ₹১০ ডেলিভারি ফি সরাসরি পার্টনারকে দিন",
      placeOrder: "অর্ডার করুন"
    },
    books: {
      title: "পুরোনো বই বিনিময়",
      subtitle: "কোর্স ও সেমিস্টার অনুযায়ী আসল ছাপানো বই কিনুন, রাখুন বা বিক্রি করুন।",
      originalOnlyNote: "শুধুমাত্র আসল ছাপানো বই। ফটোকপি, পাইরেটেড বই, PDF বা লাইব্রেরির বই নিষিদ্ধ।",
      priceGuide: "দামের নির্দেশিকা: প্রায় নতুন ৬০% · ভালো ৪৫% · চলনসই ৩০% (MRP-এর বেশি নয়)",
      wantedList: "প্রয়োজনীয় বই",
      listBook: "বই বিক্রি করুন"
    },
    common: {
      loading: "লোড হচ্ছে...",
      save: "সংরক্ষণ",
      cancel: "বাতিল",
      confirm: "নিশ্চিত",
      report: "রিপোর্ট",
      sponsored: "স্পনসরড",
      monthly: "/মাস",
      deposit: "অগ্রিম",
      brokerFee: "ব্রোকার ফি",
      free: "বিনামূল্যে"
    }
  }
};
