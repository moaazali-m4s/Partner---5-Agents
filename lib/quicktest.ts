export type SampleKey = "incomplete" | "partial" | "complete";

export const SAMPLE_ORDERS: Record<
  SampleKey,
  { customer: string; phone: string; product: string; item: string; total: number; address1: string; city: string }
> = {
  incomplete: {
    customer: "Ahmed Raza",
    phone: "+923001234567",
    product: "Cotton Kurta, Navy",
    item: "KRT-0412",
    total: 3499,
    address1: "Gulshan-e-Iqbal",
    city: "",
  },
  partial: {
    customer: "Sana Malik",
    phone: "+923211234568",
    product: "Leather Wallet, Brown",
    item: "WLT-0087",
    total: 2250,
    address1: "House 12, Phase 6, DHA",
    city: "Karachi",
  },
  complete: {
    customer: "Bilal Khan",
    phone: "+923331234569",
    product: "Wireless Earbuds",
    item: "EAR-1120",
    total: 5999,
    address1: "House 7, Street 14, Block B, Johar Town",
    city: "Lahore",
  },
};

export const QUICK_ORDERS: { sample: SampleKey; label: string }[] = [
  { sample: "incomplete", label: "New order, incomplete address (Ahmed)" },
  { sample: "partial", label: "New order, partial address (Sana)" },
  { sample: "complete", label: "New order, complete address (Bilal)" },
];

export const QUICK_REPLIES: { group: string; items: string[] }[] = [
  {
    group: "Confirmation and address",
    items: [
      "haan ji confirm kar do",
      "Gulshan-e-Iqbal",
      "Near Meezan Bank",
      "House 24, Street 5, Block C, Gulshan-e-Iqbal, Karachi",
      "Ghar number 24, gali 5, block C, Karachi",
      "हाँ, ऑर्डर कन्फर्म कर दीजिए",
      "मकान नंबर 24, गली 5, ब्लॉक सी, गुलशन-ए-इक़बाल, कराची",
      "Yes please confirm. House 24, Block C, Gulshan, Karachi",
      "nahi, cancel kar do",
    ],
  },
  {
    group: "Objections and questions",
    items: [
      "price bohat zyada hai, kuch kam ho sakta hai?",
      "delivery kitne din mein hogi?",
      "COD nahi chahiye, advance payment kar sakta hoon?",
      "agar pasand na aaya to return ho jayega?",
      "mera address kyun chahiye?",
      "क्या यह प्रोडक्ट ओरिजिनल क्वालिटी का है?",
      "Is this original quality? I am not sure about ordering online.",
      "kya aap Lahore mein showroom rakhte hain?",
    ],
  },
];

export const STARTER_KNOWLEDGE: { title: string; category: string; content: string }[] = [
  {
    title: "Delivery time",
    category: "delivery",
    content:
      "Orders are delivered in 2 to 4 working days in Karachi, Lahore, Islamabad and Rawalpindi, and 4 to 6 working days in other cities. Customers receive a tracking number once the parcel is dispatched.",
  },
  {
    title: "Payment methods",
    category: "payment",
    content:
      "Cash on delivery is available across Pakistan with no extra charge. Advance payment by bank transfer, JazzCash or Easypaisa is also accepted.",
  },
  {
    title: "Returns and exchanges",
    category: "returns",
    content:
      "Unused items can be returned or exchanged within 7 days of delivery, in their original packaging. Return delivery is free for wrong or damaged items. Otherwise the customer pays for return delivery.",
  },
  {
    title: "Quality and authenticity",
    category: "quality",
    content:
      "Every product is checked before dispatch. Items that arrive damaged or different from the listing are replaced at no cost.",
  },
  {
    title: "Price and discounts",
    category: "price",
    content:
      "Prices are fixed and include all taxes. We do not give extra discounts on individual orders. Delivery is free on orders above PKR 3,000.",
  },
  {
    title: "Why we ask for the address",
    category: "privacy",
    content:
      "We need the house number, area and city so the courier can find you without calling. The address is used only for delivery and is never shared for any other purpose.",
  },
  {
    title: "Contact the team",
    category: "support",
    content: "The store team is available on WhatsApp from 10 AM to 8 PM, Monday to Saturday.",
  },
];
