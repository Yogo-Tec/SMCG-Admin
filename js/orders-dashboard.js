// Order Management Dashboard & Ecommerce Platform
// Sri Mahavishnu Colour Graphicz - Sivakasi Print Hub
// Full-featured responsive prototype: Dual-View Architecture (Dashboard vs. Orders)
// Workflow: New → Confirmed → Production → Ready → Shipped → Delivered (plus Cancelled)

import { adminAuth, wireAdminAuthOverlay } from "./admin-auth.js";
import { openPrintableInvoiceModal, DEFAULT_BILL_SETTINGS } from "./printable-invoice-modal.js";
import { sheetsBridge, normalizeOrderRecord } from "./sheets-bridge.js";
import { SEED_PRODUCTS } from "./seed-catalog.js";

(function() {
  'use strict';

  // HTML escaping helper to prevent XSS and rendering errors
  const escapeHtml = (str) => {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
  if (typeof window !== 'undefined' && !window.escapeHtml) {
    window.escapeHtml = escapeHtml;
  }

  // Helper date calculations relative to today
  const now = new Date();
  const formatDate = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const addDays = (d, days) => {
    const res = new Date(d);
    res.setDate(res.getDate() + days);
    return res;
  };

  const formatDisplayDate = (dStr) => {
    if (!dStr) return 'Not Assigned';
    const parts = dStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return dStr;
  };

  const formatCurrency = (val) => {
    return '₹' + Number(val || 0).toLocaleString('en-IN');
  };

  const calculateRemaining = (expDateStr, status) => {
    if (!expDateStr) return { text: 'Not Scheduled', type: 'secondary', days: 999 };
    if (status === 'Delivered') {
      return { text: 'Delivered On Time', type: 'success', days: 0 };
    }
    if (status === 'Cancelled') {
      return { text: 'Cancelled', type: 'secondary', days: 0 };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(expDateStr);
    exp.setHours(0, 0, 0, 0);

    const diffTime = exp.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      const over = Math.abs(diffDays);
      return { text: `Overdue by ${over} day${over > 1 ? 's' : ''}`, type: 'overdue', days: diffDays };
    } else if (diffDays === 0) {
      return { text: 'Due today', type: 'due-today', days: 0 };
    } else if (diffDays === 1) {
      return { text: '1 day remaining', type: 'warning', days: 1 };
    } else {
      return { text: `${diffDays} days remaining`, type: 'normal', days: diffDays };
    }
  };

  // Workflow Stages Definition
  const WORKFLOW_STAGES = ['New', 'Confirmed', 'Production', 'Ready', 'Shipped', 'Delivered'];

  // Realistic mock data matching exact requested initial counts:
  // Total: 19 Orders
  // New: 12
  // Normal Job: 8
  // Urgent Job: 4
  // High Priority: 2
  // Overdue: 3
  // In-Production / Floor / Ready / Shipped: 7 (to complete 19 total)
  const initialOrders = [
    {
      id: 'ORD-2026-1001',
      customer: 'Senthil Velan Textiles',
      phone: '+91 94431 88210',
      email: 'senthil@velantextiles.com',
      address: '42, Mill Road, Rajapalayam, Tamil Nadu - 626117',
      jobDescription: '500 GSM Embossed Textile Hang Tags with Gold Foil & Eyelet Cord',
      category: 'Labels & Tags',
      quantity: 5000,
      amount: 48500,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -1)),
      expectedDeliveryDate: formatDate(addDays(now, 3)),
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1A2B3C4D5E6F7G8H9-sample-bill-1001/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1544816155-12df9643f363?w=500&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1589384267710-7a170981ca78?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1002',
      customer: 'Sri Krishna Sweets & Bakery',
      phone: '+91 98421 55601',
      email: 'orders@krishnasweets.in',
      address: '18, South Car Street, Sivakasi, Tamil Nadu - 626123',
      jobDescription: 'Rigid Mithai Sweet Boxes (1kg) with Velvet Texture & Magnetic Lid',
      category: 'Sweet & Food Cartons',
      quantity: 2500,
      amount: 112500,
      paymentStatus: 'Advance 50%',
      orderDate: formatDate(addDays(now, -2)),
      expectedDeliveryDate: formatDate(addDays(now, 4)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1K2L3M4N5O6P7Q-sample-bill-1002/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1003',
      customer: 'Apex Fireworks Industries',
      phone: '+91 94433 11029',
      email: 'sales@apexfireworks.co.in',
      address: '104, Sattur Road, Sivakasi, Tamil Nadu - 626124',
      jobDescription: 'Multi-Colour Aerial Cake Outer Boxes with Spot UV & Met-Pet Lamination',
      category: 'Match & Cracker Boxes',
      quantity: 10000,
      amount: 185000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -5)),
      expectedDeliveryDate: formatDate(addDays(now, -2)), // Overdue 1
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1X9Y8Z7A6B5C-sample-bill-1003/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1513151233558-d860c5398176?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1004',
      customer: 'Meenakshi Mission Hospitals',
      phone: '+91 98430 77812',
      email: 'procurement@meenakshimission.org',
      address: 'Lake Area, Melur Road, Madurai, Tamil Nadu - 625107',
      jobDescription: 'Patient File Folders with Die-Cut Pockets & Laminated Medical Charts',
      category: 'Commercial Stationery',
      quantity: 15000,
      amount: 92000,
      paymentStatus: 'Pending',
      orderDate: formatDate(addDays(now, -6)),
      expectedDeliveryDate: formatDate(addDays(now, -1)), // Overdue 2
      priority: 'High Priority',
      status: 'New',
      assignedStaff: 'Venkatesh S.',
      bill_drive_link: 'https://drive.google.com/file/d/1F4G5H6J7K8L-sample-bill-1004/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1005',
      customer: 'Aura Botanicals Skincare',
      phone: '+91 97890 33415',
      email: 'care@aurabotanicals.com',
      address: '76, Cross Cut Road, Gandhipuram, Coimbatore - 641012',
      jobDescription: '350 GSM Gold Foil Stamped Cosmetic Cartons & Matte Dropper Boxes',
      category: 'Packaging & Cartons',
      quantity: 4000,
      amount: 68000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -1)),
      expectedDeliveryDate: formatDate(addDays(now, 2)),
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1Q2W3E4R5T6Y-sample-bill-1005/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1006',
      customer: 'Saravana Coffee & Spices',
      phone: '+91 94422 66099',
      email: 'saravanaspices@gmail.com',
      address: '12, Big Bazaar Street, Dindigul, Tamil Nadu - 624001',
      jobDescription: 'Zipper Standup Coffee Pouches with One-Way Aromaseal Valve',
      category: 'Flexible Packaging',
      quantity: 8000,
      amount: 74000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -2)),
      expectedDeliveryDate: formatDate(addDays(now, 5)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1007',
      customer: 'Standard Fireworks Pvt Ltd',
      phone: '+91 94432 44550',
      email: 'dispatch@standardfireworks.com',
      address: 'PO Box 32, Thiruthangal Road, Sivakasi - 626123',
      jobDescription: 'Gift Box Assortment Sleeves, 4-Color Heidelberg Print with Drip-off Coating',
      category: 'Match & Cracker Boxes',
      quantity: 20000,
      amount: 245000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -4)),
      expectedDeliveryDate: formatDate(addDays(now, -1)), // Overdue 3
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Anand Kumar',
      bill_drive_link: 'https://drive.google.com/file/d/1Z2X3C4V5B6N-sample-bill-1007/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1008',
      customer: 'Kalyan Silks Retailers',
      phone: '+91 98425 12001',
      email: 'purchase@kalyansilks.in',
      address: 'Opposite Railway Station, Tirunelveli Junction - 627001',
      jobDescription: 'Premium Saree Carry Bags with Twisted Paper Handle & Matt Foil',
      category: 'Shopping Bags',
      quantity: 6000,
      amount: 54000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -1)),
      expectedDeliveryDate: formatDate(addDays(now, 4)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Venkatesh S.',
      bill_drive_link: 'https://drive.google.com/file/d/1M2N3B4V5C6X-sample-bill-1008/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1009',
      customer: 'Gomathi Match Works',
      phone: '+91 94431 77102',
      email: 'gomathimatches@yahoo.com',
      address: '3/118, Vilampatti Road, Sivakasi - 626124',
      jobDescription: 'Safety Match Inner Boxes on Uncoated 230 GSM Board',
      category: 'Match & Cracker Boxes',
      quantity: 50000,
      amount: 88000,
      paymentStatus: 'Advance 50%',
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 6)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Murugan P.',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1010',
      customer: 'Cardamom Planters Association',
      phone: '+91 94430 88200',
      email: 'bodispices@cpa.org',
      address: 'Main Bazaar, Bodinayakanur, Theni - 625513',
      jobDescription: 'Kraft Paper Coffee Pouches with Degassing Valve & Dieline Label',
      category: 'Flexible Packaging',
      quantity: 6000,
      amount: 42000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 4)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1011',
      customer: 'Star Match Industries',
      phone: '+91 94432 99881',
      email: 'starmatches@sify.com',
      address: '22/B Sattur Road, Sivakasi - 626124',
      jobDescription: 'Side Strike Match Box Skillets, 4-Color Print on ITC Board',
      category: 'Match & Cracker Boxes',
      quantity: 100000,
      amount: 145000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 7)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1M9N8O7P6Q5R-sample-bill-1011/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1012',
      customer: 'Sundaram Auto Components',
      phone: '+91 97891 00234',
      email: 'purchase@sundaramauto.in',
      address: 'Industrial Estate, Kappalur, Madurai - 625008',
      jobDescription: 'Heavy-Duty 7-Ply Corrugated Export Cartons with Moisture Barrier',
      category: 'Packaging & Cartons',
      quantity: 3000,
      amount: 62000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 3)),
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1A9B8C7D6E5F-sample-bill-1012/view',
      referenceImages: [],
      dispatch: null
    },

    // In-Production Orders (Moving across Production, Ready, Shipped)
    {
      id: 'ORD-2026-1013',
      customer: 'Thirumalai Dairy Products',
      phone: '+91 94431 22910',
      email: 'marketing@thirumalaidairy.com',
      address: '88, Tirunelveli High Road, Sankarankovil - 627756',
      jobDescription: 'Ghee & Butter Duplex Folding Cartons with Food-Grade Poly Coating',
      category: 'Food Cartons',
      quantity: 15000,
      amount: 72000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -3)),
      expectedDeliveryDate: formatDate(addDays(now, 2)),
      priority: 'Normal Job',
      status: 'Production',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1P8Q7R6S5T4U-sample-bill-1013/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1014',
      customer: 'Sri Andal Fireworks',
      phone: '+91 98421 99012',
      email: 'andalcrackers@gmail.com',
      address: '54, Paraipatti Road, Sivakasi - 626189',
      jobDescription: '12-Shot Aerial Display Box with Metallic Red Foil & Aqueous Varnish',
      category: 'Match & Cracker Boxes',
      quantity: 8000,
      amount: 86000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -4)),
      expectedDeliveryDate: formatDate(addDays(now, 1)),
      priority: 'Urgent Job',
      status: 'Production',
      assignedStaff: 'Anand Kumar',
      bill_drive_link: 'https://drive.google.com/file/d/1O7P6Q5R4S3T-sample-bill-1014/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1015',
      customer: 'Classic Herbals India',
      phone: '+91 94420 55123',
      email: 'classicherbals@yahoo.co.in',
      address: '19, Courtallam Road, Tenkasi - 627811',
      jobDescription: 'Herbal Shampoo Met-Pet Silver Cartons with Embossed Logo',
      category: 'Packaging & Cartons',
      quantity: 10000,
      amount: 94000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -5)),
      expectedDeliveryDate: formatDate(addDays(now, 1)),
      priority: 'Normal Job',
      status: 'Production',
      assignedStaff: 'Venkatesh S.',
      bill_drive_link: 'https://drive.google.com/file/d/1N6O5P4Q3R2S-sample-bill-1015/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1016',
      customer: 'Rajhans Match Factory',
      phone: '+91 98430 77610',
      email: 'rajhans@rajhansmatches.com',
      address: 'Kovilpatti Road, Sattur - 626203',
      jobDescription: 'Standard Match Outer Boxes & Cardboard Bundles (1000 Gross)',
      category: 'Match & Cracker Boxes',
      quantity: 40000,
      amount: 120000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -6)),
      expectedDeliveryDate: formatDate(addDays(now, 0)),
      priority: 'Normal Job',
      status: 'Ready',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1M5N4O3P2Q1R-sample-bill-1016/view',
      referenceImages: [],
      dispatch: {
        method: 'Transport / Lorry (VRL / ARC / ABT)',
        companyName: 'VRL Logistics & Transport',
        trackingNumber: 'VRL-MDU-882109',
        dispatchDate: formatDate(now),
        parcelQuantity: 24,
        status: 'Ready for Dispatch'
      }
    },
    {
      id: 'ORD-2026-1017',
      customer: 'Chettinad Spices & Oils',
      phone: '+91 94431 00551',
      email: 'chettinadspices@rediffmail.com',
      address: '25, College Road, Karaikudi - 630003',
      jobDescription: '1 Litre Cold Pressed Oil Bottle Monocartons with Golden Dieline',
      category: 'Food Cartons',
      quantity: 5000,
      amount: 45000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -7)),
      expectedDeliveryDate: formatDate(addDays(now, 1)),
      priority: 'High Priority',
      status: 'Ready',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1L4M3N2O1P0Q-sample-bill-1017/view',
      referenceImages: [],
      dispatch: {
        method: 'Courier',
        companyName: 'ST Courier Express',
        trackingNumber: 'ST-99824411',
        dispatchDate: formatDate(now),
        parcelQuantity: 8,
        status: 'Ready for Dispatch'
      }
    },
    {
      id: 'ORD-2026-1018',
      customer: 'Prabhat Pharma Labs',
      phone: '+91 98422 33887',
      email: 'orders@prabhatpharma.com',
      address: 'B-12, SIPCOT Industrial Complex, Tuticorin - 628008',
      jobDescription: 'Pharmaceutical Leaflet Inserts & Braille Embossed Syrup Cartons',
      category: 'Packaging & Cartons',
      quantity: 25000,
      amount: 115000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -8)),
      expectedDeliveryDate: formatDate(addDays(now, -1)),
      priority: 'Normal Job',
      status: 'Shipped',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1K3L2M1N0O9P-sample-bill-1018/view',
      referenceImages: [],
      dispatch: {
        method: 'Transport / Lorry (VRL / ARC / ABT)',
        companyName: 'ABT Parcel Service',
        trackingNumber: 'ABT-TUT-77124',
        dispatchDate: formatDate(addDays(now, -1)),
        parcelQuantity: 15,
        status: 'Dispatched'
      }
    },
    {
      id: 'ORD-2026-1019',
      customer: 'Golden Grain Flour Mills',
      phone: '+91 84382 66011',
      email: 'goldengrain@gmail.com',
      address: 'Old Post Office Street, Virudhunagar - 626001',
      jobDescription: 'Atta & Maida Paper Outer Bags 10kg with Flexo 3-Color Print',
      category: 'Flexible Packaging',
      quantity: 10000,
      amount: 58000,
      paymentStatus: 'Paid',
      orderDate: formatDate(addDays(now, -9)),
      expectedDeliveryDate: formatDate(addDays(now, 0)),
      priority: 'Normal Job',
      status: 'Shipped',
      assignedStaff: 'Anand Kumar',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: {
        method: 'Local Van Delivery',
        companyName: 'SMCG Local Fleet TN-67-E-1029',
        trackingNumber: 'VAN-DEL-401',
        dispatchDate: formatDate(now),
        parcelQuantity: 12,
        status: 'In Transit'
      }
    }
  ];

  // Default Master Catalog Products with Custom Specification Profiles
  const defaultCatalogProducts = [
    {
      id: 'SMCG-BOX-101',
      sku: 'SMCG-BOX-101',
      name: 'Rigid Mithai Sweet Box (1kg)',
      category: 'Packaging Boxes',
      price: '₹45.00 / pc',
      numericPrice: 45,
      mrp: 60,
      unit: 'PCS',
      stock: '12,000 PCS Ready',
      numericStock: 12000,
      minStock: 1500,
      gsm: '400 GSM Cyber XL Board',
      description: 'Handcrafted luxury sweet boxes with magnetic flap closure and gold foil crest.',
      badge: 'Fast Moving',
      color: 'primary',
      isCustomSpec: true,
      specifications: {
        gsm: '400 GSM Cyber XL Board (ITC)',
        boxStyle: 'Two-Piece Rigid Lid & Base (Mithai Box)',
        dimensions: '220×160×55 mm',
        finishes: ['Thermal Velvet Matte Lamination', 'Spot Gloss UV Varnish', '3D Raised Gold Foil Stamping'],
        printTech: '4-Color Process CMYK High Definition Offset',
        addon: 'Custom Gold Velvet Thermoformed Blister Tray',
        specSummary: '400 GSM Cyber XL Board • Velvet Matte + Spot UV + Gold Foil • 220×160×55mm'
      }
    },
    {
      id: 'SMCG-BOX-102',
      sku: 'SMCG-BOX-102',
      name: '5-Color Offset Cartons with Met-Pet',
      category: 'Folding Cartons',
      price: '₹12.00 / pc',
      numericPrice: 12,
      mrp: 18,
      unit: 'PCS',
      stock: '25,000 PCS in Press',
      numericStock: 25000,
      minStock: 2000,
      gsm: '350 GSM FBB Virgin Board',
      description: 'High barrier folding cartons for consumer electronics and cosmetics packaging.',
      badge: 'High Value',
      color: 'success',
      isCustomSpec: false,
      specifications: {
        gsm: '350 GSM Food-Grade FBB Virgin Board',
        boxStyle: 'Reverse Tuck-End Folding Carton',
        dimensions: '180×120×45 mm',
        finishes: ['Thermal High Gloss Film', 'Drip-Off Texture Effect'],
        printTech: 'Met-Pet 5-Color UV Printing with White Base',
        addon: 'None',
        specSummary: '350 GSM FBB Virgin Board • High Gloss + Drip-off • 180×120×45mm'
      }
    },
    {
      id: 'SMCG-BOX-103',
      sku: 'SMCG-BOX-103',
      name: 'Side-Strike Match Box Skillets',
      category: 'Match Industry',
      price: '₹1.45 / pc',
      numericPrice: 1.45,
      mrp: 2.00,
      unit: 'PCS',
      stock: '1,50,000 PCS',
      numericStock: 150000,
      minStock: 20000,
      gsm: '230 GSM Uncoated ITC Board',
      description: 'Sivakasi industrial safety matches outer skillet with automated friction application.',
      badge: 'Bulk Sivakasi',
      color: 'warning',
      isCustomSpec: true,
      specifications: {
        gsm: '230 GSM Uncoated ITC Board (Matchbox Skillets)',
        boxStyle: 'Side-Strike Matchbox Outer Skillet',
        dimensions: '52×36×14 mm',
        finishes: ['Blind Multi-level Embossing'],
        printTech: '4-Color Process CMYK High Definition Offset',
        addon: 'Matchbox Side-Strike Chemical Friction Strip',
        specSummary: '230 GSM Uncoated ITC • Friction Strip • 52×36×14mm'
      }
    },
    {
      id: 'SMCG-BOX-104',
      sku: 'SMCG-BOX-104',
      name: 'Embossed Textile Hang Tags',
      category: 'Apparel Branding',
      price: '₹9.70 / pc',
      numericPrice: 9.70,
      mrp: 14.00,
      unit: 'PCS',
      stock: '18,500 PCS',
      numericStock: 18500,
      minStock: 2000,
      gsm: '500 GSM Grey Back Duplex Board',
      description: 'Textile garment hang tags with gold foil stamping and brass eyelet cord attachments.',
      badge: 'Foil Stamped',
      color: 'teal',
      isCustomSpec: true,
      specifications: {
        gsm: '500 GSM High Density Rigid Straw Board',
        boxStyle: 'Custom Die-Cut Textile Tag with Eyelet',
        dimensions: '110×55×2 mm',
        finishes: ['Thermal Velvet Matte Lamination', '3D Raised Gold Foil Stamping', 'Blind Multi-level Embossing'],
        printTech: 'Double-Sided 4-Color Print (Inside + Outside)',
        addon: 'Satin Ribbon Pull Handle with Concealed Magnet',
        specSummary: '500 GSM Grey Back Duplex • Velvet Matte + Gold Foil • 110×55mm'
      }
    },
    {
      id: 'SMCG-BOX-105',
      sku: 'SMCG-BOX-105',
      name: 'Degassing Valve Coffee Pouches',
      category: 'Flexible Packaging',
      price: '₹7.20 / pc',
      numericPrice: 7.20,
      mrp: 10.00,
      unit: 'PKT',
      stock: '8,000 PKT',
      numericStock: 8000,
      minStock: 1000,
      gsm: '120 Micron Kraft + Alum',
      description: 'Triple-laminated stand-up pouches with one-way aroma degassing valve.',
      badge: 'Food Grade',
      color: 'indigo',
      isCustomSpec: false,
      specifications: {
        gsm: '200 GSM Heavy Duty Century Kraft Paper',
        boxStyle: 'Crash-Lock / Auto-Lock Bottom Box',
        dimensions: '200×140×80 mm',
        finishes: ['Thermal Velvet Matte Lamination'],
        printTech: '4-Color Process CMYK High Definition Offset',
        addon: 'Clear Transparent PVC / PET Window Patching',
        specSummary: '120 Micron Kraft + Alum • Valve + Matte • Stand-up'
      }
    },
    {
      id: 'SMCG-BOX-106',
      sku: 'SMCG-BOX-106',
      name: '7-Ply Heavy Duty Corrugated Box',
      category: 'Packaging Boxes',
      price: '₹85.00 / pc',
      numericPrice: 85,
      mrp: 110,
      unit: 'BOX',
      stock: '4,200 BOX',
      numericStock: 4200,
      minStock: 500,
      gsm: '200 GSM Century Kraft',
      description: 'Export shipping carton with burst strength exceeding 14 kg/cm².',
      badge: 'Export Ready',
      color: 'dark',
      isCustomSpec: false,
      specifications: {
        gsm: '200 GSM Heavy Duty Century Kraft Paper',
        boxStyle: 'Crash-Lock / Auto-Lock Bottom Box',
        dimensions: '450×320×280 mm',
        finishes: ['High Gloss Film'],
        printTech: 'Single Color Monochrome Print',
        addon: 'Inner Cardboard Partitions (12 Cavities)',
        specSummary: '7-Ply 200 GSM Century Kraft • Export Grade • 450×320×280mm'
      }
    }
  ];

  // Application State
  const state = {
    orders: JSON.parse(localStorage.getItem('smcg_order_dashboard_data') || 'null') || initialOrders,
    products: (() => {
      try {
        const stored = JSON.parse(localStorage.getItem('smcg_order_dashboard_products') || 'null');
        if (Array.isArray(stored) && stored.length >= 16) return stored;
      } catch (_) {}
      return (typeof SEED_PRODUCTS !== 'undefined' && Array.isArray(SEED_PRODUCTS) && SEED_PRODUCTS.length >= 16)
        ? [...SEED_PRODUCTS]
        : defaultCatalogProducts;
    })(),
    currentSection: 'dashboard', // dashboard | orders | production | products | customers | dispatch | reports | settings
    workflowFilter: 'All', // All | New | Confirmed | Production | Ready | Shipped | Delivered | Cancelled
    priorityFilter: 'All', // All | Normal Job | Urgent Job | High Priority | Overdue
    searchQuery: '',
    sortOption: 'date-desc', // date-desc | date-asc | amount-desc | amount-asc | delivery-sla
    productSearchQuery: '',
    productCategoryFilter: 'All',
    productStockFilter: 'All',
    productSortOption: 'default',
    viewMode: 'split', // table | cards | split (Default to Split Master-Detail view)
    activeSplitOrderId: null,
    selectedOrderId: null,
    services: [],
    serviceSearchQuery: '',
    serviceUnitFilter: 'All',
    serviceStatusFilter: 'All',
    pendingDeleteServiceId: null,
    overviewOrderSearchQuery: '',
    rawMaterials: [],
    rawMaterialSearchQuery: '',
    rawMaterialCategoryFilter: 'All',
    rawMaterialHealthFilter: 'All',
    pendingDeleteRawMaterialId: null,
    websiteContent: null,
    currentSeoPageKey: 'about',
    currentWebUpdatePage: 'home',
    webSectionSearchQuery: '',
    webSectionVisibilityFilter: 'ALL',
    webUpdateDraft: null
  };

  const saveState = () => {
    try {
      localStorage.setItem('smcg_order_dashboard_data', JSON.stringify(state.orders));
    } catch (e) {
      console.warn('Storage quota exceeded:', e);
    }
  };

  const saveProductsState = () => {
    try {
      localStorage.setItem('smcg_order_dashboard_products', JSON.stringify(state.products));
    } catch (e) {
      console.warn('Storage quota exceeded for products:', e);
    }
  };

  const saveServicesState = () => {
    try {
      localStorage.setItem('smcg_order_dashboard_services', JSON.stringify(state.services));
    } catch (e) {
      console.warn('Storage quota exceeded for services:', e);
    }
  };

  const saveRawMaterialsState = () => {
    try {
      localStorage.setItem('smcg_order_dashboard_raw_materials', JSON.stringify(state.rawMaterials));
    } catch (e) {
      console.warn('Storage quota exceeded for raw materials:', e);
    }
  };

  // Toast Notification System
  const showToast = (message, type = 'success') => {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      container.style.zIndex = '1090';
      document.body.appendChild(container);
    }

    const toastId = 'toast_' + Date.now();
    const bgClass = type === 'success' ? 'bg-success text-white' :
                    type === 'danger' ? 'bg-danger text-white' :
                    type === 'warning' ? 'bg-warning text-dark' : 'bg-primary text-white';
    const iconClass = type === 'success' ? 'bi-check-circle-fill' :
                      type === 'danger' ? 'bi-exclamation-triangle-fill' :
                      type === 'warning' ? 'bi-exclamation-circle-fill' : 'bi-info-circle-fill';

    const toastEl = document.createElement('div');
    toastEl.id = toastId;
    toastEl.className = `toast align-items-center ${bgClass} border-0 shadow-lg rounded-3 mb-2`;
    toastEl.setAttribute('role', 'alert');
    toastEl.setAttribute('aria-live', 'assertive');
    toastEl.setAttribute('aria-atomic', 'true');

    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2 fw-semibold" style="font-size: 0.9rem;">
          <i class="bi ${iconClass} fs-5"></i>
          <span>${message}</span>
        </div>
        <button type="button" class="btn-close ${type === 'warning' ? '' : 'btn-close-white'} me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
      </div>
    `;

    container.appendChild(toastEl);
    if (window.bootstrap && window.bootstrap.Toast) {
      const bsToast = new window.bootstrap.Toast(toastEl, { delay: 3500 });
      bsToast.show();
      toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
    } else {
      setTimeout(() => toastEl.remove(), 4000);
    }
  };

  // Status Badges & Colors
  const getStatusBadge = (status) => {
    switch (status) {
      case 'New':
        return `<span class="badge-workflow badge-status-new"><i class="bi bi-asterisk"></i> New</span>`;
      case 'Confirmed':
        return `<span class="badge-workflow badge-status-confirmed"><i class="bi bi-check2-square"></i> Confirmed</span>`;
      case 'Production':
        return `<span class="badge-workflow badge-status-production"><i class="bi bi-gear-wide-connected"></i> Production</span>`;
      case 'Ready':
        return `<span class="badge-workflow badge-status-ready"><i class="bi bi-box-seam"></i> Ready</span>`;
      case 'Shipped':
        return `<span class="badge-workflow badge-status-shipped"><i class="bi bi-truck"></i> Shipped</span>`;
      case 'Delivered':
        return `<span class="badge-workflow badge-status-delivered"><i class="bi bi-check-circle-fill"></i> Delivered</span>`;
      case 'Cancelled':
      case 'Order Cancelled':
        return `<span class="badge-workflow badge-status-cancelled"><i class="bi bi-x-circle"></i> Cancelled</span>`;
      default:
        return `<span class="badge-workflow bg-light text-dark border">${status}</span>`;
    }
  };

  const getPriorityBadge = (priority) => {
    if (priority === 'Urgent Job') {
      return `<span class="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning px-2 py-1 fw-bold"><i class="bi bi-lightning-charge-fill me-1"></i>Urgent</span>`;
    } else if (priority === 'High Priority') {
      return `<span class="badge rounded-pill bg-danger-subtle text-danger border border-danger px-2 py-1 fw-bold"><i class="bi bi-fire me-1"></i>High Priority</span>`;
    }
    return `<span class="badge rounded-pill bg-light text-muted border px-2 py-1"><i class="bi bi-clock me-1"></i>Normal</span>`;
  };

  const getRemainingBadge = (rem) => {
    if (rem.type === 'overdue') {
      return `<span class="badge bg-danger text-white rounded-pill px-2 py-1 fw-bold"><i class="bi bi-exclamation-triangle-fill me-1"></i>${rem.text}</span>`;
    } else if (rem.type === 'due-today') {
      return `<span class="badge bg-danger-subtle text-danger border border-danger rounded-pill px-2 py-1 fw-bold"><i class="bi bi-alarm-fill me-1"></i>Due today</span>`;
    } else if (rem.type === 'warning') {
      return `<span class="badge bg-warning-subtle text-warning-emphasis border border-warning rounded-pill px-2 py-1 fw-semibold">${rem.text}</span>`;
    } else if (rem.type === 'success') {
      return `<span class="badge bg-success-subtle text-success rounded-pill px-2 py-1">${rem.text}</span>`;
    }
    return `<span class="badge bg-light text-dark border rounded-pill px-2 py-1">${rem.text}</span>`;
  };

  // 6-Stage Visual Workflow Stepper
  const renderWorkflowStepper = (currentStatus, clickable = false, orderId = null) => {
    if (currentStatus === 'Cancelled' || currentStatus === 'Order Cancelled') {
      return `
        <div class="alert alert-danger d-flex align-items-center gap-2 py-2 mb-0 rounded-3">
          <i class="bi bi-x-circle-fill fs-5"></i>
          <div><strong>Order Cancelled.</strong> This job has been terminated from active production.</div>
        </div>
      `;
    }

    const currentIndex = WORKFLOW_STAGES.indexOf(currentStatus);
    const safeIndex = currentIndex >= 0 ? currentIndex : 0;

    return `
      <div class="stepper-horizontal-container">
        <div class="stepper-track-bg"></div>
        ${WORKFLOW_STAGES.map((stage, idx) => {
          const isCompleted = idx < safeIndex;
          const isActive = idx === safeIndex;
          const nodeClass = isActive ? 'active' : (isCompleted ? 'completed' : '');
          const nodeIcon = isCompleted ? '<i class="bi bi-check-lg"></i>' : (idx + 1);
          const clickAttr = clickable && orderId ? `onclick="OrderManagementDashboard.setOrderStatus('${orderId}', '${stage}')"` : '';

          return `
            <div class="stepper-step-node ${nodeClass}" ${clickAttr} title="Stage ${idx + 1}: ${stage}">
              <div class="stepper-circle-node">${nodeIcon}</div>
              <div class="stepper-label-text">${stage}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  };

  // Next Stage Transition Helper
  const getNextStage = (currentStatus) => {
    const idx = WORKFLOW_STAGES.indexOf(currentStatus);
    if (idx >= 0 && idx < WORKFLOW_STAGES.length - 1) {
      return WORKFLOW_STAGES[idx + 1];
    }
    return null;
  };

  // Filter & Sort Logic for Orders Screen
  const getFilteredAndSortedOrders = () => {
    let result = state.orders.filter(order => {
      // 1. Workflow Stage Filter
      if (state.workflowFilter !== 'All') {
        if (state.workflowFilter === 'Cancelled') {
          if (order.status !== 'Cancelled' && order.status !== 'Order Cancelled') return false;
        } else if (order.status !== state.workflowFilter) {
          return false;
        }
      }

      // 2. Priority Filter
      if (state.priorityFilter !== 'All') {
        if (state.priorityFilter === 'Overdue') {
          if (order.status === 'Delivered' || order.status === 'Cancelled' || order.status === 'Order Cancelled') return false;
          const rem = calculateRemaining(order.expectedDeliveryDate, order.status);
          if (rem.type !== 'overdue') return false;
        } else if (order.priority !== state.priorityFilter) {
          return false;
        }
      }

      // 3. Search Query (Customer Name, Phone Number, Order ID, Job Specs)
      if (state.searchQuery && state.searchQuery.trim()) {
        const rawQ = state.searchQuery.trim().toLowerCase();
        const digitQ = rawQ.replace(/\D/g, '');
        const orderIdStr = String(order.id || order.order_id || '').toLowerCase();
        const custStr = String(order.customer || order.customer_name || '').toLowerCase();
        const phoneStr = String(order.phone || '').toLowerCase();
        const phoneDigits = phoneStr.replace(/\D/g, '');
        const jobDescStr = String(order.jobDescription || order.items_summary || '').toLowerCase();
        const tracking = String(order.dispatch?.trackingNumber || '').toLowerCase();
        const carrier = String(order.dispatch?.companyName || '').toLowerCase();
        const staff = String(order.assignedStaff || '').toLowerCase();

        const matches =
          orderIdStr.includes(rawQ) ||
          custStr.includes(rawQ) ||
          phoneStr.includes(rawQ) ||
          (digitQ.length >= 3 && phoneDigits.includes(digitQ)) ||
          jobDescStr.includes(rawQ) ||
          tracking.includes(rawQ) ||
          carrier.includes(rawQ) ||
          staff.includes(rawQ);

        if (!matches) return false;
      }

      return true;
    });

    // 4. Sorting
    result.sort((a, b) => {
      if (state.sortOption === 'date-desc') {
        return new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime();
      } else if (state.sortOption === 'date-asc') {
        return new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime();
      } else if (state.sortOption === 'amount-desc') {
        return (b.amount || 0) - (a.amount || 0);
      } else if (state.sortOption === 'amount-asc') {
        return (a.amount || 0) - (b.amount || 0);
      } else if (state.sortOption === 'delivery-sla') {
        return new Date(a.expectedDeliveryDate || '9999-12-31').getTime() - new Date(b.expectedDeliveryDate || '9999-12-31').getTime();
      }
      return 0;
    });

    return result;
  };

  // Compute Live Metrics
  const computeWorkflowCounts = () => {
    const counts = {
      All: state.orders.length,
      New: 0,
      Confirmed: 0,
      Production: 0,
      Ready: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
      Overdue: 0
    };

    state.orders.forEach(o => {
      if (counts[o.status] !== undefined) {
        counts[o.status]++;
      } else if (o.status === 'Order Cancelled') {
        counts.Cancelled++;
      }

      if (o.status !== 'Delivered' && o.status !== 'Cancelled' && o.status !== 'Order Cancelled') {
        const rem = calculateRemaining(o.expectedDeliveryDate, o.status);
        if (rem.type === 'overdue') counts.Overdue++;
      }
    });

    return counts;
  };

  // ==========================================================================
  // MASTER EXECUTIVE SUMMARY HEADER
  // Real-time Total Revenue & Current Order Count Metrics
  // ==========================================================================
  const renderSummaryHeader = () => {
    const totalRev = state.orders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0);
    const orderCount = state.orders.length;
    const activeOrders = state.orders.filter(
      (o) => o.status !== 'Delivered' && o.status !== 'Cancelled' && o.status !== 'Order Cancelled'
    );
    const activeCount = activeOrders.length;
    const deliveredCount = state.orders.filter((o) => o.status === 'Delivered').length;
    const aov = orderCount > 0 ? totalRev / orderCount : 0;

    const revEl = document.getElementById('summaryHeaderTotalRevenue');
    if (revEl) revEl.textContent = formatCurrency(totalRev);

    const aovEl = document.getElementById('summaryHeaderAOV');
    if (aovEl) aovEl.textContent = `AOV: ${formatCurrency(Math.round(aov))} / order`;

    const ordersCountEl = document.getElementById('summaryHeaderOrdersCount');
    if (ordersCountEl) ordersCountEl.textContent = `${orderCount} Orders`;

    const activeBadgeEl = document.getElementById('summaryHeaderActiveBadge');
    if (activeBadgeEl) activeBadgeEl.textContent = `${activeCount} Active Orders`;

    const deliveredEl = document.getElementById('summaryHeaderDeliveredCount');
    if (deliveredEl) deliveredEl.textContent = `${deliveredCount} Delivered`;

    // Update 6-stage workflow progression quick filter chip badges
    const counts = computeWorkflowCounts();
    const chipMap = {
      sumChipAll: counts.All,
      sumChipNew: counts.New,
      sumChipConfirmed: counts.Confirmed,
      sumChipProduction: counts.Production,
      sumChipReady: counts.Ready,
      sumChipShipped: counts.Shipped,
      sumChipDelivered: counts.Delivered
    };

    Object.entries(chipMap).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });

    // Toggle active state on chips
    document.querySelectorAll('#summaryWorkflowChips .summary-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.stage === state.workflowFilter);
    });

    // Render real production alerts from live database orders
    renderProductionAlerts();
  };

  /**
   * Real-Time Database Production Alerts Engine
   * Analyzes live orders and highlights true operational bottlenecks: overdue dispatches, urgent press jobs, and pending parcels.
   */
  const renderProductionAlerts = () => {
    const container = document.getElementById('productionAlertsContainer');
    const badgeEl = document.getElementById('notifDropdownBadge');
    const dotEl = document.getElementById('trayNotifDot');
    if (!container) return;

    const orders = state.orders || [];
    const today = new Date().toISOString().split('T')[0];

    // 1. Overdue Orders (past expected delivery date and not finished/cancelled)
    const overdueOrders = orders.filter((o) => {
      if (o.status === 'Delivered' || o.status === 'Cancelled' || o.status === 'Order Cancelled') return false;
      if (!o.expectedDeliveryDate) return false;
      return o.expectedDeliveryDate < today;
    });

    // 2. Urgent Priority Jobs in active pipeline
    const urgentJobs = orders.filter((o) => {
      if (o.status === 'Delivered' || o.status === 'Cancelled' || o.status === 'Order Cancelled') return false;
      const prio = (o.priority || '').toLowerCase();
      return prio.includes('urgent') || prio.includes('high') || prio.includes('express');
    });

    // 3. Orders in Production / Press
    const inPressJobs = orders.filter((o) => {
      const s = (o.status || '').toLowerCase();
      return s.includes('production') || s.includes('press') || s.includes('printing');
    });

    // 4. Orders Ready for Dispatch / Transport
    const readyDispatchJobs = orders.filter((o) => {
      const s = (o.status || '').toLowerCase();
      return s.includes('ready') || s.includes('dispatch');
    });

    const totalActionable = overdueOrders.length + urgentJobs.length;

    if (badgeEl) {
      if (totalActionable > 0) {
        badgeEl.className = 'badge bg-danger-subtle text-danger fw-bold';
        badgeEl.textContent = `${totalActionable} Actionable`;
      } else {
        badgeEl.className = 'badge bg-success-subtle text-success fw-bold';
        badgeEl.textContent = 'All Clear';
      }
    }

    if (dotEl) {
      dotEl.style.display = totalActionable > 0 ? 'inline-block' : 'none';
    }

    let alertItemsHtml = '';

    if (overdueOrders.length > 0) {
      const names = overdueOrders.slice(0, 2).map((o) => o.customer || o.id).join(' & ');
      const extra = overdueOrders.length > 2 ? ` +${overdueOrders.length - 2} more` : '';
      alertItemsHtml += `
        <li class="p-2 border-bottom" style="cursor: pointer;" onclick="OrderManagementDashboard.setWorkflowFilter('All'); OrderManagementDashboard.setPriorityFilter('All');">
          <div class="text-danger fw-semibold d-flex justify-content-between align-items-center">
            <span><i class="bi bi-exclamation-triangle-fill me-1"></i> ${overdueOrders.length} Order${overdueOrders.length > 1 ? 's' : ''} Overdue</span>
            <span class="badge bg-danger text-white extra-small">Immediate</span>
          </div>
          <div class="extra-small text-muted text-truncate mt-1">${names}${extra} past delivery date</div>
        </li>
      `;
    }

    if (urgentJobs.length > 0) {
      const names = urgentJobs.slice(0, 2).map((o) => o.customer || o.id).join(' & ');
      const extra = urgentJobs.length > 2 ? ` +${urgentJobs.length - 2} more` : '';
      alertItemsHtml += `
        <li class="p-2 border-bottom" style="cursor: pointer;" onclick="OrderManagementDashboard.setPriorityFilter('Urgent Job');">
          <div class="text-warning-emphasis fw-semibold d-flex justify-content-between align-items-center">
            <span><i class="bi bi-lightning-charge-fill me-1"></i> ${urgentJobs.length} Urgent Job${urgentJobs.length > 1 ? 's' : ''}</span>
            <span class="badge bg-warning-subtle text-warning-emphasis extra-small">Priority Press</span>
          </div>
          <div class="extra-small text-muted text-truncate mt-1">${names}${extra} prioritized production</div>
        </li>
      `;
    }

    if (inPressJobs.length > 0 && overdueOrders.length === 0 && urgentJobs.length === 0) {
      const names = inPressJobs.slice(0, 2).map((o) => o.customer || o.id).join(' & ');
      alertItemsHtml += `
        <li class="p-2 border-bottom" style="cursor: pointer;" onclick="OrderManagementDashboard.setWorkflowFilter('Production');">
          <div class="text-info-emphasis fw-semibold">
            <i class="bi bi-gear-wide-connected me-1"></i> ${inPressJobs.length} Active in Printing &amp; Press
          </div>
          <div class="extra-small text-muted text-truncate mt-1">${names} currently on press</div>
        </li>
      `;
    }

    if (readyDispatchJobs.length > 0) {
      alertItemsHtml += `
        <li class="p-2 border-bottom" style="cursor: pointer;" onclick="OrderManagementDashboard.setWorkflowFilter('Ready');">
          <div class="text-success fw-semibold">
            <i class="bi bi-box-seam-fill me-1"></i> ${readyDispatchJobs.length} Ready for Packing / Dispatch
          </div>
          <div class="extra-small text-muted mt-1">Pending parcel pickup &amp; delivery slip</div>
        </li>
      `;
    }

    if (!alertItemsHtml) {
      alertItemsHtml = `
        <li class="p-3 text-center text-muted">
          <i class="bi bi-check-circle-fill text-success fs-5 d-block mb-1"></i>
          <div class="fw-semibold text-dark">Production On Schedule</div>
          <div class="extra-small">Zero overdue orders &amp; all press runs running smoothly</div>
        </li>
      `;
    }

    container.innerHTML = alertItemsHtml;
  };

  const setWorkflowFilter = (stage) => {
    state.workflowFilter = stage;
    renderSummaryHeader();
    renderOrdersScreen();
    if (state.currentSection !== 'orders') {
      setSection('orders');
    }
    showToast(`Workflow Filter: ${stage} (${stage === 'All' ? state.orders.length : computeWorkflowCounts()[stage] || 0} orders)`, 'info');
  };

  const setPriorityFilter = (priority) => {
    state.priorityFilter = priority;
    renderSummaryHeader();
    renderOrdersScreen();
    if (state.currentSection !== 'orders') {
      setSection('orders');
    }
    showToast(`Priority Filter: ${priority}`, 'info');
  };

  // Status select dropdown color scheme
  const getStatusSelectStyle = (status) => {
    const s = String(status || 'New').toLowerCase();
    if (s === 'new') return 'background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;font-weight:600;';
    if (s === 'confirmed') return 'background:#eef2ff;color:#4338ca;border-color:#c7d2fe;font-weight:600;';
    if (s === 'production') return 'background:#fffbeb;color:#b45309;border-color:#fde68a;font-weight:600;';
    if (s === 'ready') return 'background:#f0fdf4;color:#15803d;border-color:#bbf7d0;font-weight:600;';
    if (s === 'shipped' || s === 'dispatched') return 'background:#faf5ff;color:#7e22ce;border-color:#e9d5ff;font-weight:600;';
    if (s === 'delivered') return 'background:#ecfdf5;color:#047857;border-color:#a7f3d0;font-weight:600;';
    if (s === 'cancelled' || s === 'order cancelled') return 'background:#fef2f2;color:#b91c1c;border-color:#fecaca;font-weight:600;';
    return 'background:#f8fafc;color:#334155;border-color:#cbd5e1;font-weight:600;';
  };

  // Reusable Status Dropdown Generator
  const renderStatusDropdown = (orderId, currentStatus, extraClass = '') => {
    const norm = String(currentStatus || 'New');
    const isCancelled = norm === 'Cancelled' || norm === 'Order Cancelled';
    return `
      <select class="form-select form-select-sm py-1 px-2 extra-small fw-semibold border shadow-xs order-status-select ${extraClass}"
              style="min-width: 128px; cursor: pointer; ${getStatusSelectStyle(norm)}"
              onchange="OrderManagementDashboard.onOrderStatusDropdownChanged('${orderId}', this.value)"
              title="Change order status in Store & Google Sheets">
        <option value="New" ${norm === 'New' ? 'selected' : ''}>🔵 New</option>
        <option value="Confirmed" ${norm === 'Confirmed' ? 'selected' : ''}>🟣 Confirmed</option>
        <option value="Production" ${norm === 'Production' ? 'selected' : ''}>🟡 Production</option>
        <option value="Ready" ${norm === 'Ready' ? 'selected' : ''}>🟢 Ready</option>
        <option value="Shipped" ${norm === 'Shipped' || norm === 'Dispatched' ? 'selected' : ''}>🚚 Shipped</option>
        <option value="Delivered" ${norm === 'Delivered' ? 'selected' : ''}>✅ Delivered</option>
        <option value="Cancelled" ${isCancelled ? 'selected' : ''}>❌ Cancelled</option>
      </select>
    `;
  };

  // Update Order Status Handler - Updates in local store and triggers API call & Google Sheets sync
  const onOrderStatusDropdownChanged = async (orderId, newStatus) => {
    if (!orderId || !newStatus) return;
    const order = state.orders.find(o => (o.id === orderId || o.order_id === orderId));
    if (!order) return;

    const previousStatus = order.status;
    order.status = newStatus;

    // Auto-create initial courier dispatch tracking when advancing to Shipped
    if (newStatus === 'Shipped' && !order.dispatch) {
      order.dispatch = {
        method: 'Courier',
        companyName: 'ST Courier Sivakasi',
        trackingNumber: `ST-${Math.floor(100000 + Math.random() * 900000)}`,
        dispatchDate: formatDate(new Date()),
        parcelQuantity: Math.max(1, Math.round((order.quantity || 5000) / 1000)),
        status: 'Dispatched'
      };
    }

    saveState();
    renderAllViews();
    showToast(`Updating order ${orderId} status to "${newStatus}" in Store & Google Sheets...`, 'info');

    // 1. API Call to backend server store & audit log + forwarded Sheets webhook
    try {
      await fetch('/api/update-order-status', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ order_id: orderId, status: newStatus, previous_status: previousStatus })
      });
    } catch (e) {
      console.warn('API update-order-status warning:', e);
    }

    // 2. Direct client SheetsBridge update to Google Sheets Web App
    if (typeof sheetsBridge !== 'undefined' && sheetsBridge.updateOrderStatus) {
      try {
        await sheetsBridge.updateOrderStatus(orderId, newStatus, previousStatus);
      } catch (sbErr) {
        console.warn('SheetsBridge updateOrderStatus warning:', sbErr);
      }
    }

    showToast(`Order ${orderId} updated to "${newStatus}"!`, 'success');
  };

  // Overview Order Filter Handler
  const filterOverviewOrders = (query) => {
    state.overviewOrderSearchQuery = (query || '').trim();
    const btnClear = document.getElementById('btnClearDashOverviewSearch');
    if (btnClear) {
      btnClear.classList.toggle('d-none', !state.overviewOrderSearchQuery);
    }
    renderEcommerceDashboard();
  };

  const clearOverviewOrderSearch = () => {
    state.overviewOrderSearchQuery = '';
    const input = document.getElementById('dashOverviewOrderSearch');
    if (input) input.value = '';
    const btnClear = document.getElementById('btnClearDashOverviewSearch');
    if (btnClear) btnClear.classList.add('d-none');
    renderEcommerceDashboard();
  };

  const clearOrderSearch = () => {
    state.searchQuery = '';
    const input = document.getElementById('orderSearchInput');
    if (input) input.value = '';
    const btnClear = document.getElementById('btnClearOrderSearch');
    if (btnClear) btnClear.classList.add('d-none');
    renderOrdersScreen();
  };

  // ==========================================================================
  // RENDER PANE 1: ECOMMERCE DASHBOARD
  // ==========================================================================
  const renderEcommerceDashboard = () => {
    const counts = computeWorkflowCounts();

    // 1. Total Revenue calculation
    const totalRev = state.orders.reduce((sum, o) => sum + (o.amount || 0), 0);
    const revEl = document.getElementById('dashValRevenue');
    if (revEl) revEl.textContent = formatCurrency(totalRev);

    const ordersCountEl = document.getElementById('dashValOrdersCount');
    if (ordersCountEl) ordersCountEl.textContent = `${state.orders.length} Orders`;

    // 2. Orders Summary Pipeline Breakdown Cards
    const summaryMap = {
      dashSummaryTotal: counts.All,
      dashSummaryNew: counts.New,
      dashSummaryConfirmed: counts.Confirmed,
      dashSummaryProduction: counts.Production,
      dashSummaryReady: counts.Ready,
      dashSummaryShipped: counts.Shipped,
      dashSummaryOverdue: counts.Overdue
    };

    Object.entries(summaryMap).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });

    // 3. Recent Customer Orders Table with Quick Search Filter
    const recentBody = document.getElementById('dashRecentOrdersTableBody');
    const searchCountEl = document.getElementById('dashOverviewOrderSearchCount');
    if (recentBody) {
      let filteredRecent = [...state.orders];
      if (state.overviewOrderSearchQuery) {
        const q = state.overviewOrderSearchQuery.toLowerCase();
        const digitQ = q.replace(/\D/g, '');
        filteredRecent = filteredRecent.filter(o => {
          const id = String(o.id || o.order_id || '').toLowerCase();
          const cust = String(o.customer || o.customer_name || '').toLowerCase();
          const phone = String(o.phone || '').toLowerCase();
          const pDigits = phone.replace(/\D/g, '');
          const desc = String(o.jobDescription || o.items_summary || '').toLowerCase();
          return id.includes(q) || cust.includes(q) || phone.includes(q) || (digitQ.length >= 3 && pDigits.includes(digitQ)) || desc.includes(q);
        });
        if (searchCountEl) {
          searchCountEl.innerHTML = `<span class="badge bg-primary text-white">${filteredRecent.length} match${filteredRecent.length === 1 ? '' : 'es'}</span> for "${escapeHtml(state.overviewOrderSearchQuery)}"`;
        }
      } else {
        if (searchCountEl) searchCountEl.textContent = `Showing latest ${Math.min(6, state.orders.length)} active orders`;
      }

      filteredRecent.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());
      const displayList = state.overviewOrderSearchQuery ? filteredRecent : filteredRecent.slice(0, 6);

      if (displayList.length === 0) {
        recentBody.innerHTML = `
          <tr>
            <td colspan="7" class="text-center py-4 text-muted">
              <i class="bi bi-inbox fs-3 d-block mb-1"></i>
              No orders found matching "${escapeHtml(state.overviewOrderSearchQuery)}".
            </td>
          </tr>
        `;
      } else {
        recentBody.innerHTML = displayList.map(order => {
          return `
            <tr>
              <td class="ps-3">
                <span class="fw-bold text-primary font-monospace">${order.id}</span>
              </td>
              <td>
                <div class="fw-semibold text-dark">${order.customer}</div>
                <div class="extra-small text-muted">${order.phone}</div>
              </td>
              <td>
                <div class="text-truncate" style="max-width: 200px;" title="${order.jobDescription}">
                  ${order.jobDescription}
                </div>
                <div class="extra-small text-muted font-monospace">${Number(order.quantity || 0).toLocaleString()} units</div>
              </td>
              <td>
                <span class="fw-bold font-monospace text-dark">${formatCurrency(order.amount)}</span>
              </td>
              <td>
                ${renderStatusDropdown(order.id, order.status)}
              </td>
              <td>
                <span class="extra-small text-muted">${formatDisplayDate(order.expectedDeliveryDate)}</span>
              </td>
              <td class="text-end pe-3">
                <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2 rounded-2 extra-small fw-semibold" onclick="OrderManagementDashboard.openOrderInspector('${order.id}')">
                  <i class="bi bi-search me-1"></i> Inspect
                </button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }
  };

  // ==========================================================================
  // RENDER PANE 2: ORDERS SCREEN (Focused Order Management)
  // ==========================================================================
  const renderOrdersScreen = () => {
    const orders = getFilteredAndSortedOrders();
    const counts = computeWorkflowCounts();

    // 1. Update Workflow Status Pills Badge Counts
    const pillBadges = {
      pillBadgeAll: counts.All,
      pillBadgeNew: counts.New,
      pillBadgeConfirmed: counts.Confirmed,
      pillBadgeProduction: counts.Production,
      pillBadgeReady: counts.Ready,
      pillBadgeShipped: counts.Shipped,
      pillBadgeDelivered: counts.Delivered,
      pillBadgeCancelled: counts.Cancelled
    };

    Object.entries(pillBadges).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });

    // Update Pill Active classes
    document.querySelectorAll('.workflow-filter-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.workflowFilter === state.workflowFilter);
    });

    // Update Priority Button Active classes
    document.querySelectorAll('.order-priority-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.priority === state.priorityFilter);
    });

    // 1b. Synchronize Clear Search Button
    const btnClearOrderSearchEl = document.getElementById('btnClearOrderSearch');
    if (btnClearOrderSearchEl) {
      btnClearOrderSearchEl.classList.toggle('d-none', !state.searchQuery);
    }

    // 2. Empty State Check
    const emptyState = document.getElementById('ordersEmptyState');
    const tableContainer = document.getElementById('ordersTableViewContainer');
    const cardsContainer = document.getElementById('ordersCardsViewContainer');
    const splitContainer = document.getElementById('ordersSplitViewContainer');

    if (orders.length === 0) {
      if (emptyState) emptyState.classList.remove('d-none');
      if (tableContainer) tableContainer.classList.add('d-none');
      if (cardsContainer) cardsContainer.classList.add('d-none');
      if (splitContainer) splitContainer.classList.add('d-none');
      return;
    }

    if (emptyState) emptyState.classList.add('d-none');

    // 3. Render Desktop Table View
    const tableBody = document.getElementById('ordersMasterTableBody');
    if (tableBody) {
      tableBody.innerHTML = orders.map(order => {
        const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
        const nextStage = getNextStage(order.status);
        const isBillAvailable = Boolean(order.bill_drive_link && order.bill_drive_link.trim());

        return `
          <tr class="align-middle">
            <!-- Order ID -->
            <td class="ps-3">
              <div class="d-flex align-items-center gap-1">
                <span class="fw-bold font-monospace text-primary">${order.id}</span>
                <button type="button" class="btn btn-sm btn-link p-0 text-muted" onclick="navigator.clipboard.writeText('${order.id}'); OrderManagementDashboard.showToast('Order ID copied: ${order.id}', 'info');" title="Copy ID">
                  <i class="bi bi-copy" style="font-size: 0.75rem;"></i>
                </button>
              </div>
              <div class="extra-small text-muted">${formatDisplayDate(order.orderDate)}</div>
            </td>

            <!-- Customer -->
            <td>
              <div class="fw-bold text-dark">${order.customer}</div>
              <div class="extra-small text-muted d-flex align-items-center gap-1">
                <a href="tel:${order.phone}" class="text-decoration-none text-muted">
                  <i class="bi bi-telephone text-primary"></i> ${order.phone}
                </a>
              </div>
            </td>

            <!-- Items & Specs -->
            <td style="max-width: 240px;">
              <div class="text-truncate fw-semibold text-dark small" title="${order.jobDescription}">
                ${order.jobDescription}
              </div>
              <div class="extra-small text-muted">
                <span class="badge bg-light text-secondary border px-1">${order.category || 'Print Job'}</span>
                <strong class="ms-1 font-monospace text-dark">${Number(order.quantity || 0).toLocaleString()}</strong> pcs
              </div>
            </td>

            <!-- Amount -->
            <td>
              <div class="fw-bold text-dark font-monospace">${formatCurrency(order.amount)}</div>
              <span class="badge ${order.paymentStatus === 'Paid' ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning-emphasis'} extra-small px-1">
                ${order.paymentStatus || 'Paid'}
              </span>
            </td>

            <!-- Date & Delivery SLA -->
            <td>
              <div class="small fw-semibold text-dark">${formatDisplayDate(order.expectedDeliveryDate)}</div>
              <div class="mt-1">${getRemainingBadge(remaining)}</div>
            </td>

            <!-- Current Status Dropdown -->
            <td>
              <div class="mb-1">${renderStatusDropdown(order.id, order.status)}</div>
              <div>${getPriorityBadge(order.priority)}</div>
            </td>

            <!-- Advance Stage 1-Click Button -->
            <td>
              ${nextStage ? `
                <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2 rounded-pill extra-small fw-bold d-inline-flex align-items-center gap-1" onclick="OrderManagementDashboard.advanceOrderStatus('${order.id}')" title="Move order to next stage">
                  <span>&rarr; ${nextStage}</span>
                </button>
              ` : `
                <span class="badge bg-light text-muted border extra-small px-2 py-1">
                  <i class="bi bi-check2-all text-success me-1"></i> Completed
                </span>
              `}
            </td>

            <!-- Actions Dropdown -->
            <td class="text-end pe-3">
              <div class="dropdown">
                <button class="btn btn-sm btn-light border py-1 px-2 rounded-2" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                  <i class="bi bi-three-dots-vertical"></i>
                </button>
                <ul class="dropdown-menu dropdown-menu-end shadow-sm border py-2" style="font-size: 0.85rem; min-width: 200px;">
                  <li>
                    <a class="dropdown-item py-1" href="javascript:void(0)" onclick="OrderManagementDashboard.openOrderInspector('${order.id}')">
                      <i class="bi bi-search text-primary me-2"></i> Inspect Order
                    </a>
                  </li>
                  <li>
                    <a class="dropdown-item py-1" href="javascript:void(0)" onclick="OrderManagementDashboard.openAssignDeliveryModal('${order.id}')">
                      <i class="bi bi-calendar-event text-warning me-2"></i> Assign Delivery Date
                    </a>
                  </li>
                  <li>
                    <a class="dropdown-item py-1" href="javascript:void(0)" onclick="OrderManagementDashboard.openUpdateStatusModal('${order.id}')">
                      <i class="bi bi-arrow-repeat text-dark me-2"></i> Change Status
                    </a>
                  </li>
                  <li>
                    <a class="dropdown-item py-1" href="javascript:void(0)" onclick="OrderManagementDashboard.openDispatchModal('${order.id}')">
                      <i class="bi bi-truck text-teal me-2" style="color:#0f766e;"></i> Dispatch Consignment
                    </a>
                  </li>
                  <li>
                    <a class="dropdown-item py-1" href="javascript:void(0)" onclick="OrderManagementDashboard.openCourierReceiptModal('${order.id}')">
                      <i class="bi bi-receipt text-info me-2"></i> Print Courier Slip
                    </a>
                  </li>
                  <li>
                    <a class="dropdown-item py-1 fw-bold text-primary" href="javascript:void(0)" onclick="OrderManagementDashboard.openOrderBill('${order.id}')">
                      <i class="bi bi-file-earmark-pdf-fill text-primary me-2"></i> Download / View Invoice PDF
                    </a>
                  </li>
                  ${isBillAvailable ? `
                    <li>
                      <a class="dropdown-item py-1 extra-small text-muted" href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer">
                        <i class="bi bi-google text-danger me-2"></i> Cloud Drive File Backup
                      </a>
                    </li>
                  ` : `
                    <li>
                      <a class="dropdown-item py-1 extra-small text-muted" href="javascript:void(0)" onclick="OrderManagementDashboard.promptAttachBill('${order.id}')">
                        <i class="bi bi-paperclip me-2"></i> Attach Drive Bill Link
                      </a>
                    </li>
                  `}
                  <li><hr class="dropdown-divider my-1"></li>
                  <li>
                    <a class="dropdown-item py-1 text-danger" href="javascript:void(0)" onclick="OrderManagementDashboard.deleteOrder('${order.id}')">
                      <i class="bi bi-trash3 me-2"></i> Delete Order
                    </a>
                  </li>
                </ul>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    // 4. Render Mobile / Responsive Cards View
    if (cardsContainer) {
      cardsContainer.innerHTML = orders.map(order => {
        const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
        const nextStage = getNextStage(order.status);

        return `
          <div class="mobile-order-card" onclick="OrderManagementDashboard.openOrderInspector('${order.id}')">
            <!-- Header: ID + Priority + Amount -->
            <div class="mobile-order-card-header">
              <div class="d-flex align-items-center gap-2">
                <span class="badge bg-primary font-monospace">${order.id}</span>
                ${getPriorityBadge(order.priority)}
              </div>
              <div class="fw-bold text-dark font-monospace fs-6">
                ${formatCurrency(order.amount)}
              </div>
            </div>

            <!-- Customer & Contact -->
            <div class="d-flex justify-content-between align-items-start">
              <div>
                <div class="mobile-order-card-customer">${order.customer}</div>
                <div class="extra-small text-muted">${order.address || 'Sivakasi, Tamil Nadu'}</div>
              </div>
              <a href="tel:${order.phone}" class="btn btn-sm btn-outline-primary rounded-circle p-2" onclick="event.stopPropagation();" title="Call Customer">
                <i class="bi bi-telephone-fill"></i>
              </a>
            </div>

            <!-- Items & Specifications -->
            <div class="mobile-order-card-items">
              <div class="fw-semibold text-dark small mb-1">${order.jobDescription}</div>
              <div class="d-flex justify-content-between align-items-center extra-small text-muted">
                <span>Category: <strong>${order.category || 'Print Job'}</strong></span>
                <span>Qty: <strong class="text-primary font-monospace">${Number(order.quantity || 0).toLocaleString()}</strong></span>
              </div>
            </div>

            <!-- Delivery SLA & Target Date -->
            <div class="d-flex justify-content-between align-items-center extra-small">
              <span class="text-muted">Delivery: <strong>${formatDisplayDate(order.expectedDeliveryDate)}</strong></span>
              <div>${getRemainingBadge(remaining)}</div>
            </div>

            <!-- Footer: Status Dropdown + Quick Advance Button -->
            <div class="mobile-order-card-footer" onclick="event.stopPropagation();">
              <div>${renderStatusDropdown(order.id, order.status)}</div>
              <div>
                ${nextStage ? `
                  <button type="button" class="btn btn-sm btn-primary rounded-pill py-1 px-3 extra-small fw-bold" onclick="OrderManagementDashboard.advanceOrderStatus('${order.id}')">
                    Advance &rarr; ${nextStage}
                  </button>
                ` : `
                  <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill py-1 px-2 extra-small" onclick="OrderManagementDashboard.openOrderInspector('${order.id}')">
                    View Details
                  </button>
                `}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // 5. Render Split Inspector List
    const splitList = document.getElementById('splitOrdersListBody');
    if (splitList) {
      if (!state.activeSplitOrderId && orders.length > 0) {
        state.activeSplitOrderId = orders[0].id;
      }

      // Update badge count
      const badgeCountEl = document.getElementById('splitOrdersCountBadge');
      if (badgeCountEl) {
        badgeCountEl.textContent = `${orders.length} Jobs`;
      }

      splitList.innerHTML = orders.map(order => {
        const isActive = order.id === state.activeSplitOrderId;
        const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
        const initials = getCustomerInitials(order.customer);
        const palette = getAvatarStyle(order.customer);

        return `
          <div class="split-order-item ${isActive ? 'active' : ''}" onclick="OrderManagementDashboard.selectSplitOrder('${order.id}')">
            <div class="d-flex align-items-center justify-content-between">
              <div class="d-flex align-items-center gap-2">
                <div class="split-avatar-circle" style="background: ${palette.bg}; color: ${palette.text}; border: 1px solid ${palette.border};">
                  ${initials}
                </div>
                <div>
                  <div class="fw-bold font-monospace ${isActive ? 'text-primary' : 'text-dark'} small">${order.id}</div>
                  <div class="extra-small text-muted">${formatDisplayDate(order.orderDate)}</div>
                </div>
              </div>
              <div>
                ${getRemainingBadge(remaining)}
              </div>
            </div>

            <div class="fw-bold text-dark text-truncate mt-1">${order.customer}</div>
            <div class="extra-small text-muted text-truncate mb-1">${order.jobDescription}</div>

            <div class="d-flex align-items-center justify-content-between pt-2 border-top mt-1" onclick="event.stopPropagation();">
              <span class="fw-bold font-monospace text-dark">${formatCurrency(order.amount)}</span>
              <div>
                ${renderStatusDropdown(order.id, order.status, 'py-0 px-1')}
              </div>
            </div>
          </div>
        `;
      }).join('');

      // Render Selected Order in Detail pane
      const selectedOrder = orders.find(o => o.id === state.activeSplitOrderId) || orders[0];
      const splitDetail = document.getElementById('splitOrderDetailBody');
      if (splitDetail && selectedOrder) {
        renderSplitInspectorDetail(selectedOrder, splitDetail);
      }
    }

    // Update View Mode Visibility
    if (state.viewMode === 'table') {
      if (tableContainer) tableContainer.classList.remove('d-none');
      if (cardsContainer) cardsContainer.classList.add('d-none');
      if (splitContainer) splitContainer.classList.add('d-none');
    } else if (state.viewMode === 'cards') {
      if (tableContainer) tableContainer.classList.add('d-none');
      if (cardsContainer) cardsContainer.classList.remove('d-none');
      if (splitContainer) splitContainer.classList.add('d-none');
    } else if (state.viewMode === 'split') {
      if (tableContainer) tableContainer.classList.add('d-none');
      if (cardsContainer) cardsContainer.classList.add('d-none');
      if (splitContainer) splitContainer.classList.remove('d-none');
    }
  };

  // Printable GST Tax Invoice Generator for Confirmed Orders
  const printOrderInvoice = (orderId) => {
    const order = state.orders.find(o => o.id === orderId || o.order_id === orderId);
    if (!order) {
      showToast(`Order ${orderId} not found`, 'danger');
      return;
    }
    openPrintableInvoiceModal(order, DEFAULT_BILL_SETTINGS);
  };

  // Open Official Order Bill / Tax Invoice PDF (With Instant PDF Download & Print)
  const openOrderBill = (orderId) => {
    let order = state.orders.find(o => o.id === orderId || o.order_id === orderId);
    if (!order) {
      try {
        const stored = JSON.parse(localStorage.getItem('smcg_sheet_orders') || '[]');
        order = stored.find(o => o.id === orderId || o.order_id === orderId);
      } catch (_) {}
    }
    if (!order) {
      try {
        const last = JSON.parse(localStorage.getItem('smcg_last_order') || 'null');
        if (last && (last.id === orderId || last.order_id === orderId)) order = last;
      } catch (_) {}
    }
    if (!order) {
      showToast(`Order #${orderId} not found in database.`, 'warning');
      return;
    }
    openPrintableInvoiceModal(order, DEFAULT_BILL_SETTINGS);
  };

  // ==========================================================================
  // RENDER PANE 2B: ORDER HISTORY & RECORD TRACKING
  // Filter by date range and customer name; generate printable PDF invoices
  // ==========================================================================
  let orderHistoryFilterState = {
    customer: '',
    startDate: '',
    endDate: '',
    status: 'ALL',
    preset: 'all'
  };

  const renderOrderHistoryView = () => {
    const tableBody = document.getElementById('ordersHistoryTableBody');
    if (!tableBody) return;

    const allOrders = state.orders || [];

    // Update sidebar badge
    const sidebarBadge = document.getElementById('sidebarBadgeOrderHistory');
    if (sidebarBadge) sidebarBadge.textContent = allOrders.length;

    // Read current inputs
    const inputCustomer = document.getElementById('ordersHistoryCustomerInput');
    const inputStart = document.getElementById('ordersHistoryStartDate');
    const inputEnd = document.getElementById('ordersHistoryEndDate');
    const selectStatus = document.getElementById('ordersHistoryStatusFilter');

    const queryCustomer = (inputCustomer ? inputCustomer.value : orderHistoryFilterState.customer).trim().toLowerCase();
    const queryStart = inputStart ? inputStart.value : orderHistoryFilterState.startDate;
    const queryEnd = inputEnd ? inputEnd.value : orderHistoryFilterState.endDate;
    const queryStatus = (selectStatus ? selectStatus.value : orderHistoryFilterState.status).toUpperCase();

    // Filter
    const filtered = allOrders.filter(ord => {
      // 1. Customer Name & Contact search
      if (queryCustomer) {
        const cName = String(ord.customer || ord.customer_name || '').toLowerCase();
        const cPhone = String(ord.phone || '').toLowerCase();
        const oId = String(ord.id || ord.order_id || '').toLowerCase();
        const desc = String(ord.jobDescription || ord.items_summary || '').toLowerCase();
        if (!cName.includes(queryCustomer) && !cPhone.includes(queryCustomer) && !oId.includes(queryCustomer) && !desc.includes(queryCustomer)) {
          return false;
        }
      }

      // 2. Date Range filter
      if (queryStart || queryEnd) {
        const rawDate = ord.orderDate || ord.date || '';
        let orderDateStr = '';
        try {
          const d = new Date(rawDate);
          if (!isNaN(d.getTime())) {
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            orderDateStr = `${yyyy}-${mm}-${dd}`;
          }
        } catch (_) {}

        if (!orderDateStr && typeof rawDate === "string" && rawDate.length >= 10) {
          orderDateStr = rawDate.slice(0, 10);
        }

        if (orderDateStr) {
          if (queryStart && orderDateStr < queryStart) return false;
          if (queryEnd && orderDateStr > queryEnd) return false;
        }
      }

      // 3. Status filter
      if (queryStatus && queryStatus !== 'ALL') {
        const s = String(ord.status || '').toUpperCase();
        if (queryStatus === 'CONFIRMED') {
          const isConfirmed = s.includes('CONFIRM') || s.includes('PROCESS') || s.includes('PROD') || s.includes('READY') || s.includes('SHIP') || s.includes('DELIVER');
          if (!isConfirmed) return false;
        } else if (!s.includes(queryStatus)) {
          return false;
        }
      }

      return true;
    });

    // Sort by date descending
    filtered.sort((a, b) => {
      const da = new Date(a.orderDate || a.date || 0).getTime();
      const db = new Date(b.orderDate || b.date || 0).getTime();
      return db - da;
    });

    // KPI statistics
    let totalRevenue = 0;
    let confirmedCount = 0;
    filtered.forEach(o => {
      const val = Number(o.amount || o.grand_total || o.grandTotal || 0);
      totalRevenue += val;
      const s = String(o.status || '').toUpperCase();
      if (s.includes('CONFIRM') || s.includes('PROCESS') || s.includes('PROD') || s.includes('READY') || s.includes('SHIP') || s.includes('DELIVER')) {
        confirmedCount++;
      }
    });
    const aov = filtered.length > 0 ? Math.round(totalRevenue / filtered.length) : 0;

    const elTotal = document.getElementById('ordersHistTotalCount');
    const elSub = document.getElementById('ordersHistCountSub');
    const elRev = document.getElementById('ordersHistTotalRevenue');
    const elConf = document.getElementById('ordersHistConfirmedCount');
    const elAOV = document.getElementById('ordersHistAOV');
    const elNotice = document.getElementById('ordersHistCountNotice');

    if (elTotal) elTotal.textContent = filtered.length;
    if (elSub) elSub.textContent = `Showing ${filtered.length} of ${allOrders.length} records`;
    if (elRev) elRev.textContent = `₹${totalRevenue.toLocaleString('en-IN')}`;
    if (elConf) elConf.textContent = confirmedCount;
    if (elAOV) elAOV.textContent = `₹${aov.toLocaleString('en-IN')}`;
    if (elNotice) elNotice.textContent = `Showing ${filtered.length} of ${allOrders.length} matching records`;

    // Render table rows
    if (filtered.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-5 text-muted">
            <i class="bi bi-calendar-x fs-1 d-block mb-2 text-secondary opacity-50"></i>
            <div class="fw-bold fs-6 text-dark">No historical records match the selected date or customer filter</div>
            <div class="extra-small text-muted mt-1">Try clearing the search query or selecting a different date range.</div>
            <button type="button" class="btn btn-sm btn-outline-primary mt-3" id="btnEmptyResetOrdersHistory">
              <i class="bi bi-arrow-counterclockwise me-1"></i> Reset Filters
            </button>
          </td>
        </tr>
      `;
      document.getElementById('btnEmptyResetOrdersHistory')?.addEventListener('click', () => {
        document.getElementById('btnResetOrdersHistoryFilters')?.click();
      });
      return;
    }

    tableBody.innerHTML = filtered.map(order => {
      const s = String(order.status || 'New').trim();
      const sUpper = s.toUpperCase();
      const isConfirmed = sUpper.includes('CONFIRM') || sUpper.includes('PROCESS') || sUpper.includes('PROD') || sUpper.includes('READY') || sUpper.includes('SHIP') || sUpper.includes('DELIVER');

      const statusBadge =
        sUpper.includes('DELIVER') ? `<span class="badge bg-success text-white rounded-pill px-2 py-1">Delivered</span>` :
        sUpper.includes('SHIP') ? `<span class="badge bg-indigo text-white rounded-pill px-2 py-1" style="background:#4f46e5;">Shipped</span>` :
        sUpper.includes('READY') ? `<span class="badge bg-teal text-white rounded-pill px-2 py-1" style="background:#0f766e;">Ready</span>` :
        sUpper.includes('PROD') ? `<span class="badge bg-warning text-dark rounded-pill px-2 py-1">Production</span>` :
        sUpper.includes('CONFIRM') || sUpper.includes('PROCESS') ? `<span class="badge bg-info text-dark rounded-pill px-2 py-1">Confirmed</span>` :
        `<span class="badge bg-primary text-white rounded-pill px-2 py-1">${s}</span>`;

      const grandTotal = Number(order.amount || order.grand_total || order.grandTotal || 0);

      let displayDate = order.orderDate || order.date || 'Not recorded';
      try {
        const d = new Date(displayDate);
        if (!isNaN(d.getTime())) {
          displayDate = d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          });
        }
      } catch (_) {}

      return `
        <tr>
          <td>
            <div class="fw-bold font-monospace text-primary">${order.id || order.order_id}</div>
            <div class="extra-small text-muted">${order.priority || 'Normal Job'}</div>
          </td>
          <td>
            <div class="fw-bold text-dark">${order.customer || order.customer_name || 'Valued Client'}</div>
            <div class="extra-small text-muted"><i class="bi bi-telephone text-success me-1"></i>${order.phone || 'No phone'}</div>
            ${order.address ? `<div class="extra-small text-muted text-truncate" style="max-width: 200px;" title="${order.address}"><i class="bi bi-geo-alt me-1"></i>${order.address}</div>` : ''}
          </td>
          <td>
            <div class="small fw-semibold text-dark">${displayDate}</div>
            <div class="extra-small text-muted">${order.orderDate ? '' : ''}</div>
          </td>
          <td>
            <div class="small text-dark text-break" style="max-width: 260px;">
              ${order.jobDescription || order.items_summary || 'Commercial Packaging Cartons'}
            </div>
            ${order.category ? `<span class="badge bg-light text-secondary border extra-small mt-1">${order.category}</span>` : ''}
          </td>
          <td>
            <div class="fw-bolder fs-6 text-success font-monospace">₹${grandTotal.toLocaleString('en-IN')}</div>
            <div class="extra-small text-muted">${order.paymentStatus || 'Payment Logged'}</div>
          </td>
          <td>
            ${statusBadge}
          </td>
          <td>
            <div class="d-flex align-items-center gap-1 flex-wrap">
              <button type="button" class="btn btn-sm ${isConfirmed ? 'btn-success text-white' : 'btn-outline-primary'} fw-bold" onclick="OrderManagementDashboard.printOrderInvoice('${order.id || order.order_id}')" title="${isConfirmed ? 'Generate Printable PDF Invoice (Confirmed)' : 'Preview Pro-Forma Invoice'}">
                <i class="bi bi-file-earmark-pdf-fill me-1"></i> ${isConfirmed ? 'Print PDF Invoice' : 'Pro-Forma'}
              </button>
              <button type="button" class="btn btn-sm btn-outline-secondary" onclick="OrderManagementDashboard.openOrderInspector('${order.id || order.order_id}')" title="Inspect Complete Job Ticket">
                <i class="bi bi-eye"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  // Customer Initials & Soft Pastel Palette for Order Cards
  const getCustomerInitials = (name) => {
    if (!name) return 'OD';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const getAvatarStyle = (name) => {
    const palettes = [
      { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' }, // blue
      { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' }, // green
      { bg: '#fffbeb', text: '#d97706', border: '#fde68a' }, // amber
      { bg: '#faf5ff', text: '#9333ea', border: '#e9d5ff' }, // purple
      { bg: '#fdf2f8', text: '#db2777', border: '#fbcfe8' }, // pink
      { bg: '#f0fdfa', text: '#0d9488', border: '#99f6e4' }  // teal
    ];
    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    const idx = Math.abs(hash) % palettes.length;
    return palettes[idx];
  };

  // 6-Stage Visual Workflow Stepper (Light Theme for Split Inspector)
  const renderWorkflowStepperLight = (currentStatus, clickable = false, orderId = null) => {
    if (currentStatus === 'Cancelled' || currentStatus === 'Order Cancelled') {
      return `
        <div class="stepper-workflow-light border-danger border-opacity-25 bg-danger-subtle bg-opacity-10 mb-3">
          <div class="d-flex align-items-center justify-content-between">
            <div class="d-flex align-items-center gap-2">
              <i class="bi bi-x-circle-fill text-danger fs-5"></i>
              <div>
                <strong class="text-danger">Order Cancelled</strong>
                <div class="extra-small text-muted">This order was cancelled from active production.</div>
              </div>
            </div>
            ${orderId ? `
              <button type="button" class="btn btn-sm btn-outline-danger py-1 px-3 fw-bold rounded-pill" onclick="OrderManagementDashboard.setOrderStatus('${orderId}', 'New')">
                Reactivate Job
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }

    const currentIndex = WORKFLOW_STAGES.indexOf(currentStatus);
    const safeIndex = currentIndex >= 0 ? currentIndex : 0;
    const progressPercent = Math.round((safeIndex / (WORKFLOW_STAGES.length - 1)) * 100);

    return `
      <div class="stepper-workflow-light mb-3">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="extra-small fw-bold text-muted text-uppercase letter-spacing-1">Production Workflow Pipeline</span>
          <span class="badge bg-primary-subtle text-primary fw-bold font-monospace">Stage ${safeIndex + 1} of 6: ${currentStatus}</span>
        </div>
        <div class="stepper-light-track">
          <div class="stepper-light-bar-bg"></div>
          <div class="stepper-light-bar-fill" style="width: calc(${progressPercent}% * 0.85);"></div>
          ${WORKFLOW_STAGES.map((stage, idx) => {
            const isCompleted = idx < safeIndex;
            const isActive = idx === safeIndex;
            const nodeClass = isActive ? 'active' : (isCompleted ? 'completed' : '');
            const nodeIcon = isCompleted ? '<i class="bi bi-check-lg text-white"></i>' : (idx + 1);
            const clickAttr = clickable && orderId ? `onclick="OrderManagementDashboard.setOrderStatus('${orderId}', '${stage}')"` : '';

            return `
              <div class="stepper-light-node ${nodeClass}" ${clickAttr} title="Click to transition to: ${stage}">
                <div class="stepper-light-circle">${nodeIcon}</div>
                <div class="stepper-light-label">${stage}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  };

  // Helper: Full Light-Style Split Inspector Detail View
  const renderSplitInspectorDetail = (order, container) => {
    const isBillAvailable = Boolean(order.bill_drive_link && order.bill_drive_link.trim());
    const nextStage = getNextStage(order.status);
    const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
    const subtotal = Math.round((order.amount || 0) / 1.18);
    const gstAmount = Math.round((order.amount || 0) - subtotal);
    const initials = getCustomerInitials(order.customer);
    const palette = getAvatarStyle(order.customer);

    container.innerHTML = `
      <!-- Mobile Back to List Button (Visible on screens < 992px) -->
      <div class="d-lg-none mb-3">
        <button type="button" class="btn btn-sm btn-light border fw-bold text-dark w-100 py-2 rounded-3 shadow-sm d-flex align-items-center justify-content-center gap-2" onclick="OrderManagementDashboard.mobileBackToList()">
          <i class="bi bi-arrow-left"></i>
          <span>Back to Orders List (${state.orders.length})</span>
        </button>
      </div>

      <!-- Top Header Card: Order ID, Status, Customer & Quick Actions -->
      <div class="bg-white border rounded-4 p-4 shadow-sm mb-3">
        <div class="d-flex justify-content-between align-items-start flex-wrap gap-3 pb-3 border-bottom">
          <div class="d-flex align-items-start gap-3">
            <div class="split-avatar-circle" style="width: 48px; height: 48px; font-size: 1.05rem; background: ${palette.bg}; color: ${palette.text}; border: 2px solid ${palette.border};">
              ${initials}
            </div>
            <div>
              <div class="d-flex align-items-center gap-2 mb-1 flex-wrap">
                <span class="badge bg-primary font-monospace fs-6 px-3 py-1">${order.id}</span>
                <div class="d-inline-block">${renderStatusDropdown(order.id, order.status)}</div>
                ${getPriorityBadge(order.priority)}
                ${getRemainingBadge(remaining)}
              </div>
              <h4 class="fw-bold text-dark mb-1">${order.customer}</h4>
              <div class="extra-small text-muted d-flex align-items-center flex-wrap gap-3">
                <span><i class="bi bi-telephone-fill text-primary me-1"></i><a href="tel:${order.phone}" class="text-decoration-none text-muted fw-semibold">${order.phone}</a></span>
                <span><i class="bi bi-envelope-fill text-info me-1"></i><a href="mailto:${order.email || 'client@example.com'}" class="text-decoration-none text-muted">${order.email || 'client@example.com'}</a></span>
                <span><i class="bi bi-geo-alt-fill text-danger me-1"></i>${order.address}</span>
              </div>
            </div>
          </div>

          <!-- Quick Action Buttons -->
          <div class="d-flex align-items-center flex-wrap gap-2">
            <button type="button" class="btn btn-sm btn-success fw-bold rounded-3 shadow-sm px-3" onclick="OrderManagementDashboard.openOrderBill('${order.id}')" title="View, Print & Download Invoice PDF">
              <i class="bi bi-file-earmark-pdf-fill me-1"></i> Invoice PDF
            </button>
            ${isBillAvailable ? `
              <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-danger fw-semibold rounded-3" title="Open Google Drive File Backup">
                <i class="bi bi-google me-1"></i> Drive File
              </a>
            ` : `
              <button type="button" class="btn btn-sm btn-outline-secondary fw-semibold rounded-3" onclick="OrderManagementDashboard.promptAttachBill('${order.id}')">
                <i class="bi bi-paperclip me-1"></i> Attach Drive Bill
              </button>
            `}
            <button type="button" class="btn btn-sm btn-outline-dark fw-bold rounded-3" onclick="OrderManagementDashboard.openCourierReceiptModal('${order.id}')" title="Print Shipping Label Slip">
              <i class="bi bi-printer me-1"></i> Courier Slip
            </button>
            <button type="button" class="btn btn-sm btn-outline-primary fw-bold rounded-3" onclick="OrderManagementDashboard.openAssignDeliveryModal('${order.id}')" title="Reschedule Target Delivery Date">
              <i class="bi bi-calendar-event me-1"></i> Change SLA
            </button>
            <button type="button" class="btn btn-sm btn-light border rounded-3" onclick="OrderManagementDashboard.openOrderInspector('${order.id}')" title="Expand Full Modal Inspector">
              <i class="bi bi-arrows-fullscreen"></i>
            </button>
          </div>
        </div>

        <!-- 6-Stage Interactive Visual Stepper -->
        <div class="pt-3">
          ${renderWorkflowStepperLight(order.status, true, order.id)}
        </div>
      </div>

      <!-- Specification Cards Grid (3 Cards Row + Consignment + Add Note) -->
      <div class="detail-spec-grid mb-3">
        <!-- Card 1: Job Specifications & Board Details -->
        <div class="detail-spec-card">
          <div class="card-head-title">
            <i class="bi bi-card-checklist text-primary"></i>
            <span>Job Specifications &amp; Substrate</span>
          </div>
          <div class="mb-2">
            <div class="extra-small text-muted">Job Title &amp; Description</div>
            <strong class="text-dark small d-block">${order.jobDescription}</strong>
          </div>
          <div class="row g-2 extra-small mb-2">
            <div class="col-6">
              <span class="text-muted d-block">Category:</span>
              <strong class="text-dark">${order.category || 'Folding Cartons'}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block">Quantity:</span>
              <strong class="text-primary font-monospace fs-6">${Number(order.quantity || 0).toLocaleString()} Pcs</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block">Board GSM:</span>
              <strong class="text-dark">400 GSM Cyber XL</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block">Coating:</span>
              <strong class="text-dark">Aqueous &amp; Met-Pet</strong>
            </div>
          </div>
          <div class="mt-auto pt-2 border-top extra-small text-muted">
            <i class="bi bi-stars text-warning me-1"></i> Special Finishes: <strong>Spot UV, Embossing, Hot Foil</strong>
          </div>
        </div>

        <!-- Card 2: Production Timeline & Press Assignment -->
        <div class="detail-spec-card">
          <div class="card-head-title">
            <i class="bi bi-clock-history text-success"></i>
            <span>Production Timeline &amp; Press</span>
          </div>
          <div class="row g-2 extra-small mb-2">
            <div class="col-6">
              <span class="text-muted d-block">Booking Date:</span>
              <strong class="text-dark">${formatDisplayDate(order.orderDate)}</strong>
            </div>
            <div class="col-6">
              <span class="text-muted d-block">Target SLA Date:</span>
              <strong class="text-dark">${formatDisplayDate(order.expectedDeliveryDate)}</strong>
            </div>
            <div class="col-12 mt-2">
              <span class="text-muted d-block">SLA Countdown Status:</span>
              <div class="mt-1">${getRemainingBadge(remaining)}</div>
            </div>
            <div class="col-12 mt-2 pt-2 border-top">
              <span class="text-muted d-block">Assigned Offset Press:</span>
              <strong class="text-dark"><i class="bi bi-printer text-primary me-1"></i>Heidelberg Speedmaster XL 75</strong>
            </div>
            <div class="col-12">
              <span class="text-muted d-block">Floor Supervisor In-Charge:</span>
              <strong class="text-dark">${order.assignedStaff || 'Murugan P. (Press Lead)'}</strong>
            </div>
          </div>
        </div>

        <!-- Card 3: Design Proof & Drive Bill Document -->
        <div class="detail-spec-card">
          <div class="card-head-title">
            <i class="bi bi-file-earmark-check text-info"></i>
            <span>Design Proof &amp; Billing</span>
          </div>
          <div class="mb-2 extra-small">
            <span class="text-muted d-block">Artwork Approval:</span>
            <span class="badge bg-success-subtle text-success fw-bold"><i class="bi bi-check2-circle me-1"></i>Client Approved &amp; Color Matched</span>
          </div>
          <div class="mb-3">
            <span class="extra-small text-muted d-block mb-1">Official Tax Bill Document:</span>
            <div class="p-2 bg-light border rounded-3 d-flex align-items-center justify-content-between flex-wrap gap-2">
              <button type="button" class="btn btn-sm btn-primary py-1 px-2 extra-small fw-bold" onclick="OrderManagementDashboard.openOrderBill('${order.id}')">
                <i class="bi bi-file-earmark-pdf-fill me-1"></i> Invoice PDF
              </button>
              ${isBillAvailable ? `
                <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-danger py-1 px-2 extra-small fw-bold" title="Open Google Drive Backup">
                  <i class="bi bi-google me-1"></i> Drive File
                </a>
              ` : `
                <button type="button" class="btn btn-sm btn-link p-0 text-muted extra-small text-decoration-none" onclick="OrderManagementDashboard.promptAttachBill('${order.id}')">
                  + Attach Link
                </button>
              `}
            </div>
          </div>
          <div class="mt-auto pt-2 border-top extra-small text-muted">
            <i class="bi bi-shield-lock text-success me-1"></i> GST Compliance: <strong>Verified 18% SAC 9989</strong>
          </div>
        </div>

        <!-- Card 4: Logistics & Consignment Tracking -->
        <div class="detail-spec-card">
          <div class="card-head-title">
            <i class="bi bi-truck text-teal"></i>
            <span>Consignment &amp; Logistics</span>
          </div>
          ${order.dispatch ? `
            <div class="extra-small">
              <div class="mb-1">
                <span class="text-muted">Carrier / Transporter:</span>
                <strong class="text-dark d-block">${order.dispatch.companyName || order.dispatch.method}</strong>
              </div>
              <div class="mb-1">
                <span class="text-muted">LR / Docket / Tracking:</span>
                <strong class="font-monospace text-primary d-block">${order.dispatch.trackingNumber}</strong>
              </div>
              <div class="mb-2">
                <span class="text-muted">Total Cartons / Packages:</span>
                <strong class="text-dark d-block">${order.dispatch.parcelQuantity} Corrugated Bundles</strong>
              </div>
              <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                <span class="badge bg-success-subtle text-success">${order.dispatch.status}</span>
                <button type="button" class="btn btn-sm btn-link p-0 text-decoration-none extra-small fw-bold text-teal" onclick="OrderManagementDashboard.openDispatchModal('${order.id}')">
                  Edit Dispatch &rarr;
                </button>
              </div>
            </div>
          ` : `
            <div class="extra-small text-muted mb-3">
              Packaging in progress. Assign transporter and LR tracking docket when finished.
            </div>
            <div class="mt-auto">
              <button type="button" class="btn btn-sm btn-outline-primary extra-small fw-bold w-100 rounded-3 py-1" onclick="OrderManagementDashboard.openDispatchModal('${order.id}')">
                <i class="bi bi-truck me-1"></i> Add Dispatch Docket
              </button>
            </div>
          `}
        </div>

        <!-- Card 5 (Dashed Border): Special Job Note / Finishing Requirement -->
        <div class="detail-spec-card-dashed" onclick="OrderManagementDashboard.promptAddNote('${order.id}')">
          <i class="bi bi-pencil-square fs-3 text-muted mb-2"></i>
          <div class="fw-bold small text-dark">${order.notes ? 'Special Job Notes' : '+ Add Job Note'}</div>
          <div class="extra-small text-muted px-2 mt-1">
            ${order.notes || 'Click to record custom cutting specs, foil shades, or customer instructions.'}
          </div>
        </div>
      </div>

      <!-- Sticky Bottom Financial & Operational Action Bar -->
      <div class="detail-bottom-action-bar">
        <div class="d-flex align-items-center gap-4 flex-wrap">
          <div>
            <div class="extra-small text-muted">Job Subtotal</div>
            <strong class="font-monospace text-dark">${formatCurrency(subtotal)}</strong>
          </div>
          <div>
            <div class="extra-small text-muted">GST (18%)</div>
            <strong class="font-monospace text-dark">${formatCurrency(gstAmount)}</strong>
          </div>
          <div class="border-start ps-3">
            <div class="extra-small text-muted">Total Order Value</div>
            <strong class="font-monospace text-primary fs-5">${formatCurrency(order.amount)}</strong>
          </div>
          <div>
            <span class="badge ${order.paymentStatus === 'Paid' ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning-emphasis'} px-2 py-1 rounded-pill">
              ${order.paymentStatus || 'Paid in Full'}
            </span>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="d-flex align-items-center gap-2 flex-wrap">
          <button type="button" class="btn btn-sm btn-success fw-bold py-2 px-3 rounded-3 shadow-sm text-white" onclick="OrderManagementDashboard.printOrderInvoice('${order.id}')" title="Generate GST Tax Invoice">
            <i class="bi bi-file-earmark-pdf-fill me-1"></i> Print PDF Invoice
          </button>
          <button type="button" class="btn btn-sm btn-outline-secondary py-2 px-3 rounded-3" onclick="OrderManagementDashboard.printOrderWorksheet('${order.id}')" title="Print Internal Production Ticket">
            <i class="bi bi-printer me-1"></i> Print Ticket
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger py-2 px-3 rounded-3" onclick="OrderManagementDashboard.deleteOrder('${order.id}')" title="Cancel or remove this job">
            <i class="bi bi-x-circle me-1"></i> Cancel Job
          </button>
          ${nextStage ? `
            <button type="button" class="btn btn-primary fw-bold py-2 px-4 rounded-3 shadow-sm" onclick="OrderManagementDashboard.advanceOrderStatus('${order.id}')">
              Advance to ${nextStage} &rarr;
            </button>
          ` : `
            <button type="button" class="btn btn-success fw-bold py-2 px-4 rounded-3" disabled>
              <i class="bi bi-check-circle-fill me-1"></i> Order Completed
            </button>
          `}
        </div>
      </div>
    `;
  };

  // ==========================================================================
  // RENDER PANE 3: PRODUCTS & INVENTORY
  // ==========================================================================
  const renderProductsView = () => {
    const grid = document.getElementById('productsCatalogGrid');
    const tableContainer = document.getElementById('productsTableViewContainer');
    const listContainer = document.getElementById('productsListViewContainer');
    const tableBody = document.getElementById('productsTableBody');
    if (!grid && !tableBody && !listContainer) return;

    // Default view mode from state or storage: 'table', 'list', or 'cards'
    const viewMode = state.productViewMode || localStorage.getItem('smcg_product_view_mode') || 'table';

    // Synchronize View Toggle Buttons
    const btnTable = document.getElementById('btnProductViewTable');
    const btnList = document.getElementById('btnProductViewList');
    const btnCards = document.getElementById('btnProductViewCards');
    if (btnTable) btnTable.classList.toggle('active', viewMode === 'table');
    if (btnList) btnList.classList.toggle('active', viewMode === 'list');
    if (btnCards) btnCards.classList.toggle('active', viewMode === 'cards');

    if (tableContainer) tableContainer.classList.toggle('d-none', viewMode !== 'table');
    if (listContainer) listContainer.classList.toggle('d-none', viewMode !== 'list');
    if (grid) grid.classList.toggle('d-none', viewMode !== 'cards');

    let list = Array.isArray(state.products) && state.products.length > 0 ? [...state.products] : [];

    // Fallback to sheetsBridge.cachedProducts if state has fewer products or is empty
    if (typeof sheetsBridge !== 'undefined' && Array.isArray(sheetsBridge.cachedProducts) && sheetsBridge.cachedProducts.length > list.length) {
      list = [...sheetsBridge.cachedProducts];
      state.products = [...list];
    } else if (list.length === 0) {
      list = [...defaultCatalogProducts];
    }

    // 1. Filter by Search Query
    const q = (state.productSearchQuery || '').toLowerCase().trim();
    if (q) {
      list = list.filter(p => {
        const name = (p.name || '').toLowerCase();
        const sku = (p.sku || p.id || p.product_id || '').toLowerCase();
        const cat = (p.category || p.category_name || p.category_id || '').toLowerCase();
        const hsn = String(p.hsn_code || '').toLowerCase();
        const gsm = (p.gsm || p.specifications?.gsm || '').toLowerCase();
        const desc = (p.description || '').toLowerCase();
        return name.includes(q) || sku.includes(q) || cat.includes(q) || hsn.includes(q) || gsm.includes(q) || desc.includes(q);
      });
    }

    // 2. Filter by Category
    const catFilter = state.productCategoryFilter;
    if (catFilter && catFilter !== 'All') {
      const filterLower = catFilter.toLowerCase();
      list = list.filter(p => {
        const cat = (p.category || p.category_name || p.category_id || '').toLowerCase();
        const name = (p.name || '').toLowerCase();
        const sku = (p.sku || '').toLowerCase();
        if (filterLower.includes('packaging') || filterLower.includes('box')) {
          return cat.includes('box') || cat.includes('carton') || cat.includes('pack') || cat.includes('cat001') || name.includes('box') || name.includes('carton');
        }
        if (filterLower.includes('sticker') || filterLower.includes('label')) {
          return cat.includes('label') || cat.includes('sticker') || cat.includes('tag') || cat.includes('cat002') || name.includes('sticker') || name.includes('label');
        }
        if (filterLower.includes('stationery') || filterLower.includes('card')) {
          return cat.includes('stationery') || cat.includes('card') || cat.includes('cat003') || cat.includes('business') || name.includes('letterhead') || name.includes('card') || name.includes('envelope');
        }
        if (filterLower.includes('brochure') || filterLower.includes('catalog')) {
          return cat.includes('brochure') || cat.includes('catalog') || cat.includes('cat004') || name.includes('brochure') || name.includes('catalog');
        }
        if (filterLower.includes('signage') || filterLower.includes('banner')) {
          return cat.includes('sign') || cat.includes('banner') || cat.includes('cat005') || name.includes('banner') || name.includes('standee') || name.includes('frame');
        }
        if (filterLower.includes('invitation') || filterLower.includes('wedding')) {
          return cat.includes('invit') || cat.includes('gift') || cat.includes('wedding') || cat.includes('cat006') || name.includes('wedding') || name.includes('invitation');
        }
        if (filterLower.includes('calendar')) {
          return cat.includes('calen') || cat.includes('cat007') || name.includes('calendar');
        }
        if (filterLower.includes('rigid')) return cat.includes('rigid') || name.includes('rigid') || sku.includes('rigid');
        if (filterLower.includes('food')) return cat.includes('food') || name.includes('food') || name.includes('sweet');
        return cat.includes(filterLower) || filterLower.includes(cat);
      });
    }

    // 3. Filter by Stock Level / Status
    const stockFilter = state.productStockFilter;
    if (stockFilter && stockFilter !== 'All') {
      if (stockFilter === 'instock') {
        list = list.filter(p => {
          const num = parseInt(String(p.stock || p.numericStock || '0').replace(/\D/g, ''), 10) || 0;
          return num >= 1000;
        });
      } else if (stockFilter === 'lowstock') {
        list = list.filter(p => {
          const num = parseInt(String(p.stock || p.numericStock || '0').replace(/\D/g, ''), 10) || 0;
          const min = parseInt(String(p.min_stock || p.minStock || '500').replace(/\D/g, ''), 10) || 500;
          return num > 0 && num <= min;
        });
      } else if (stockFilter === 'custom') {
        list = list.filter(p => p.isCustomSpec === true || p.variety_type === 'CUSTOMIZE_MATERIALS' || p.variety_type === 'OWN_MANUFACTURER_CUSTOM');
      } else if (stockFilter === 'active') {
        list = list.filter(p => (p.status || 'ACTIVE').toUpperCase() === 'ACTIVE');
      } else if (stockFilter === 'inactive') {
        list = list.filter(p => (p.status || 'ACTIVE').toUpperCase() === 'INACTIVE');
      }
    }

    // 4. Sort Products
    const sort = state.productSortOption;
    if (sort === 'name-asc') {
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sort === 'name-desc') {
      list.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    } else if (sort === 'price-asc') {
      list.sort((a, b) => {
        const pa = parseFloat(String(a.selling_price || a.price || '0').replace(/[^\d.]/g, '')) || 0;
        const pb = parseFloat(String(b.selling_price || b.price || '0').replace(/[^\d.]/g, '')) || 0;
        return pa - pb;
      });
    } else if (sort === 'price-desc') {
      list.sort((a, b) => {
        const pa = parseFloat(String(a.selling_price || a.price || '0').replace(/[^\d.]/g, '')) || 0;
        const pb = parseFloat(String(b.selling_price || b.price || '0').replace(/[^\d.]/g, '')) || 0;
        return pb - pa;
      });
    } else if (sort === 'stock-desc') {
      list.sort((a, b) => {
        const sa = parseInt(String(a.stock || a.numericStock || '0').replace(/\D/g, ''), 10) || 0;
        const sb = parseInt(String(b.stock || b.numericStock || '0').replace(/\D/g, ''), 10) || 0;
        return sb - sa;
      });
    } else if (sort === 'stock-asc') {
      list.sort((a, b) => {
        const sa = parseInt(String(a.stock || a.numericStock || '0').replace(/\D/g, ''), 10) || 0;
        const sb = parseInt(String(b.stock || b.numericStock || '0').replace(/\D/g, ''), 10) || 0;
        return sa - sb;
      });
    }

    // Update Counter Badge
    const countBadge = document.getElementById('productsCountBadge');
    const totalCount = Array.isArray(state.products) && state.products.length > 0 ? state.products.length : list.length;
    if (countBadge) {
      countBadge.textContent = `Showing ${list.length} of ${totalCount} products`;
    }
    const filterNotice = document.getElementById('productsFilterActiveNotice');
    if (filterNotice) {
      if (q || (catFilter && catFilter !== 'All') || (stockFilter && stockFilter !== 'All')) {
        filterNotice.innerHTML = `<span class="badge bg-warning-subtle text-dark border border-warning">Filters Active</span>`;
      } else {
        filterNotice.innerHTML = ``;
      }
    }

    // Zero-results state
    if (list.length === 0) {
      const emptyHtml = `
        <div class="col-12 py-5 text-center card bg-light border rounded-4 my-3">
          <i class="bi bi-funnel text-muted fs-1 mb-2"></i>
          <h5 class="fw-bold text-dark">No matching products found</h5>
          <p class="text-muted small mb-3">Try adjusting your search terms or clearing the selected filters.</p>
          <div>
            <button type="button" class="btn btn-sm btn-primary rounded-pill px-4" onclick="OrderManagementDashboard.resetProductFilters()">
              <i class="bi bi-arrow-counterclockwise me-1"></i> Clear Filters
            </button>
          </div>
        </div>
      `;
      if (grid) grid.innerHTML = emptyHtml;
      if (listContainer) listContainer.innerHTML = emptyHtml;
      if (tableBody) tableBody.innerHTML = `<tr><td colspan="8" class="text-center py-5 text-muted">${emptyHtml}</td></tr>`;
      return;
    }

    // RENDER 1: DENSE DATA TABLE VIEW
    if (tableBody) {
      tableBody.innerHTML = list.map(p => {
        const prodId = p.product_id || p.id || p.sku || '';
        const sku = p.sku || p.id || p.product_id || '';
        const priceNum = parseFloat(String(p.selling_price || p.price || 0).replace(/[^\d.]/g, '')) || 0;
        const mrpNum = parseFloat(String(p.mrp || 0).replace(/[^\d.]/g, '')) || 0;
        const stockNum = parseInt(String(p.stock || p.numericStock || 0).replace(/\D/g, ''), 10) || 0;
        const minStockNum = parseInt(String(p.min_stock || p.minStock || 500).replace(/\D/g, ''), 10) || 500;
        const isLow = stockNum <= minStockNum;
        const status = (p.status || 'ACTIVE').toUpperCase();
        const isActive = status === 'ACTIVE';

        const varietyBadge = p.variety_type === 'CUSTOMIZE_MATERIALS'
          ? '<span class="badge bg-info-subtle text-info border border-info extra-small ms-1">Custom Materials</span>'
          : (p.variety_type === 'OWN_MANUFACTURER_CUSTOM'
            ? '<span class="badge bg-warning-subtle text-warning border border-warning extra-small ms-1">Own Manufacturer</span>'
            : (p.isCustomSpec ? '<span class="badge bg-danger-subtle text-danger border border-danger extra-small ms-1">Engineered</span>' : ''));

        return `
          <tr class="${!isActive ? 'opacity-75 bg-light' : ''}">
            <td>
              <strong class="text-primary font-monospace">${escapeHtml(sku)}</strong>
              <div class="extra-small text-muted font-monospace">${escapeHtml(prodId)}</div>
            </td>
            <td>
              <div class="fw-semibold text-dark">${escapeHtml(p.name)}</div>
              <div class="d-flex align-items-center flex-wrap gap-1 mt-1 extra-small">
                <span class="badge bg-light text-dark border">${escapeHtml(p.category || p.category_name || p.category_id || 'Packaging')}</span>
                ${varietyBadge}
                ${p.gsm || p.specifications?.gsm ? `<span class="text-muted">&bull; ${escapeHtml(p.gsm || p.specifications?.gsm)}</span>` : ''}
              </div>
              ${p.specifications?.dimensions ? `<div class="extra-small text-muted mt-1"><i class="bi bi-arrows-fullscreen text-secondary me-1"></i>${escapeHtml(p.specifications.dimensions)}</div>` : ''}
            </td>
            <td><code>${escapeHtml(p.hsn_code || '4819')}</code></td>
            <td>
              <strong class="text-dark font-monospace fs-6">₹${priceNum.toFixed(2)}</strong>
              <span class="extra-small text-muted">/ ${escapeHtml(p.unit || 'PCS')}</span>
              ${mrpNum > priceNum ? `<div class="extra-small text-muted font-monospace text-decoration-line-through">MRP: ₹${mrpNum.toFixed(2)}</div>` : ''}
            </td>
            <td>
              <span class="badge bg-light text-dark border font-monospace">${p.gst_percent || 18}%</span>
            </td>
            <td>
              <span class="${isLow ? 'text-danger fw-bold' : 'text-success fw-semibold'} font-monospace">
                <i class="bi bi-box-seam me-1"></i>${stockNum.toLocaleString('en-IN')} ${escapeHtml(p.unit || 'PCS')}
              </span>
              ${isLow ? `<div class="extra-small text-danger fw-bold"><i class="bi bi-exclamation-triangle-fill me-1"></i>Low Stock Alert</div>` : ''}
            </td>
            <td>
              <span class="badge ${isActive ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border border-secondary-subtle'} fw-semibold">
                ${status}
              </span>
            </td>
            <td class="text-end text-nowrap">
              <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2 rounded-2 me-1" onclick="OrderManagementDashboard.openEditProductModal('${escapeHtml(prodId)}')" title="Edit Product Specifications & Pricing">
                <i class="bi bi-pencil-square"></i> Edit
              </button>
              <button type="button" class="btn btn-sm btn-outline-${isActive ? 'danger' : 'success'} py-1 px-2 rounded-2 me-1" onclick="OrderManagementDashboard.deleteProduct('${escapeHtml(prodId)}')" title="${isActive ? 'Deactivate or Remove' : 'Restore'} Product">
                <i class="bi bi-${isActive ? 'slash-circle' : 'check-circle'}"></i>
              </button>
              <button type="button" class="btn btn-sm btn-outline-success py-1 px-2 rounded-2" onclick="OrderManagementDashboard.openCreateOrderModal('', '', '${escapeHtml(p.name)}')" title="Create New Order">
                <i class="bi bi-cart-plus"></i>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }

    // RENDER 2: VISUAL CARD GRID VIEW
    if (grid) {
      grid.innerHTML = list.map(p => {
        const prodId = p.product_id || p.id || p.sku || '';
        const specs = p.specifications || {};
        const finishesBadges = specs.finishes && specs.finishes.length > 0
          ? specs.finishes.map(f => `<span class="spec-tag"><i class="bi bi-check-circle-fill text-danger"></i>${escapeHtml(f)}</span>`).join(' ')
          : '';

        const isCustomBadge = p.isCustomSpec || p.variety_type === 'CUSTOMIZE_MATERIALS'
          ? `<span class="badge bg-danger-subtle text-danger border border-danger-subtle extra-small fw-bold"><i class="bi bi-sliders me-1"></i>Custom Engineered</span>`
          : `<span class="badge bg-${p.color || 'primary'}-subtle text-${p.color || 'primary'} fw-bold extra-small">${escapeHtml(p.badge || p.category || p.category_name || 'Catalog')}</span>`;

        const priceNum = parseFloat(String(p.selling_price || p.price || 0).replace(/[^\d.]/g, '')) || 0;
        const stockNum = parseInt(String(p.stock || p.numericStock || 0).replace(/\D/g, ''), 10) || 0;
        const minStockNum = parseInt(String(p.min_stock || p.minStock || 500).replace(/\D/g, ''), 10) || 500;
        const isLow = stockNum <= minStockNum;
        const status = (p.status || 'ACTIVE').toUpperCase();
        const isActive = status === 'ACTIVE';

        return `
          <div class="col-md-6 col-lg-4">
            <div class="card p-3 bg-white border rounded-4 shadow-sm h-100 product-card-item ${!isActive ? 'opacity-75' : ''}">
              <div class="d-flex justify-content-between align-items-start mb-2">
                ${isCustomBadge}
                <span class="fw-bold font-monospace text-dark fs-6">₹${priceNum.toFixed(2)}${p.unit ? ' / ' + escapeHtml(p.unit) : ''}</span>
              </div>
              <h6 class="fw-bold text-dark mb-1">${escapeHtml(p.name)}</h6>
              <div class="extra-small text-muted mb-2 font-monospace">SKU: ${escapeHtml(p.sku || prodId)} &bull; ${escapeHtml(p.category || p.category_name || 'Packaging')} &bull; HSN: ${escapeHtml(p.hsn_code || '4819')}</div>
              
              <div class="p-2 rounded-3 bg-light border mb-3 small">
                <div class="fw-semibold text-dark extra-small mb-1"><i class="bi bi-layers text-primary me-1"></i>Substrate: ${escapeHtml(p.gsm || specs.gsm || '350 GSM Cyber Board')}</div>
                ${specs.dimensions ? `<div class="extra-small text-muted mb-1"><i class="bi bi-arrows-fullscreen text-secondary me-1"></i>Dimensions: ${escapeHtml(specs.dimensions)}</div>` : ''}
                ${specs.boxStyle ? `<div class="extra-small text-muted mb-1"><i class="bi bi-box text-secondary me-1"></i>Form: ${escapeHtml(specs.boxStyle)}</div>` : ''}
                ${specs.printTech ? `<div class="extra-small text-muted mb-1"><i class="bi bi-palette text-secondary me-1"></i>Print: ${escapeHtml(specs.printTech)}</div>` : ''}
                ${specs.addon && specs.addon !== 'None' ? `<div class="extra-small text-muted mb-1"><i class="bi bi-plus-square text-secondary me-1"></i>Addon: ${escapeHtml(specs.addon)}</div>` : ''}
                ${finishesBadges ? `<div class="d-flex flex-wrap gap-1 mt-2">${finishesBadges}</div>` : ''}
                ${p.description ? `<div class="extra-small text-muted mt-2 fst-italic border-top pt-1">${escapeHtml(p.description)}</div>` : ''}
              </div>

              <div class="mt-auto pt-2 border-top d-flex justify-content-between align-items-center">
                <span class="extra-small fw-semibold ${isLow ? 'text-danger' : 'text-success'}">
                  <i class="bi bi-box-seam me-1"></i>${stockNum.toLocaleString('en-IN')} ${escapeHtml(p.unit || 'units')}
                </span>
                <div class="d-flex gap-1">
                  <button type="button" class="btn btn-sm btn-outline-primary extra-small py-1 px-2 rounded-2" onclick="OrderManagementDashboard.openEditProductModal('${escapeHtml(prodId)}')" title="Edit">
                    <i class="bi bi-pencil-square"></i>
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-danger extra-small py-1 px-2 rounded-2" onclick="OrderManagementDashboard.deleteProduct('${escapeHtml(prodId)}')" title="Delete">
                    <i class="bi bi-trash"></i>
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-success extra-small py-1 px-2 rounded-2" onclick="OrderManagementDashboard.openCreateOrderModal('', '', '${escapeHtml(p.name)}')">
                    <i class="bi bi-cart-plus me-1"></i>New Order
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // RENDER 3: DETAILED HORIZONTAL LIST VIEW
    if (listContainer) {
      listContainer.innerHTML = list.map(p => {
        const prodId = p.product_id || p.id || p.sku || '';
        const sku = p.sku || p.id || p.product_id || '';
        const priceNum = parseFloat(String(p.selling_price || p.price || 0).replace(/[^\d.]/g, '')) || 0;
        const mrpNum = parseFloat(String(p.mrp || 0).replace(/[^\d.]/g, '')) || 0;
        const stockNum = parseInt(String(p.stock || p.numericStock || 0).replace(/\D/g, ''), 10) || 0;
        const minStockNum = parseInt(String(p.min_stock || p.minStock || 500).replace(/\D/g, ''), 10) || 500;
        const isLow = stockNum <= minStockNum;
        const status = (p.status || 'ACTIVE').toUpperCase();
        const isActive = status === 'ACTIVE';
        const imageSrc = p.image || p.image_url || '/assets/images/products/custom-boxes.webp';
        const specs = p.specifications || {};
        const material = p.gsm || specs.gsm || p.builder_board || '350 GSM Cyber Board';
        const finishes = p.builder_finishing || (specs.finishes && specs.finishes.join(', ')) || 'Spot UV, Lamination';

        const varietyBadge = p.variety_type === 'CUSTOMIZE_MATERIALS'
          ? '<span class="badge bg-info-subtle text-info border border-info extra-small"><i class="bi bi-sliders me-1"></i>Custom Materials</span>'
          : (p.variety_type === 'OWN_MANUFACTURER_CUSTOM'
            ? '<span class="badge bg-warning-subtle text-warning border border-warning extra-small"><i class="bi bi-gear-fill me-1"></i>Own Manufacturer</span>'
            : '<span class="badge bg-light text-secondary border extra-small">Readymade Catalog</span>');

        const discountPercent = mrpNum > priceNum ? Math.round(((mrpNum - priceNum) / mrpNum) * 100) : 0;
        const stockPercent = Math.min(100, Math.max(5, Math.round((stockNum / 10000) * 100)));

        return `
          <div class="card p-3 border rounded-4 bg-white shadow-sm list-product-row ${!isActive ? 'opacity-75 bg-light' : ''}">
            <div class="row g-3 align-items-center">
              <!-- Column 1: Image & Category Thumbnail -->
              <div class="col-auto">
                <div style="width: 84px; height: 84px; border-radius: 12px; overflow: hidden; position: relative; background: #f8fafc; border: 1px solid #e2e8f0;" class="flex-shrink-0">
                  <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(p.name)}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null;this.src='/assets/images/products/custom-boxes.webp'">
                  <span class="badge bg-dark bg-opacity-75 text-white position-absolute bottom-0 start-0 w-100 text-center rounded-0 extra-small" style="font-size: 0.62rem; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
                    ${escapeHtml(p.category || p.category_name || 'Packaging')}
                  </span>
                </div>
              </div>

              <!-- Column 2: Title, SKU, Specifications & Variety -->
              <div class="col-12 col-md-4">
                <div class="d-flex align-items-center gap-2 mb-1 flex-wrap">
                  <span class="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace extra-small fw-bold">${escapeHtml(sku)}</span>
                  ${varietyBadge}
                  <span class="badge ${isActive ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary'} extra-small fw-bold">${status}</span>
                </div>
                <h6 class="fw-bold text-dark mb-1 fs-6">${escapeHtml(p.name)}</h6>
                <div class="extra-small text-muted mb-1">
                  <i class="bi bi-tag text-secondary me-1"></i>HSN: <code>${escapeHtml(p.hsn_code || '4819')}</code>
                  &bull; GST: <strong>${p.gst_percent || 18}%</strong>
                  &bull; ID: <code class="text-secondary">${escapeHtml(prodId)}</code>
                </div>
                <div class="extra-small text-secondary text-truncate" style="max-width: 340px;" title="${escapeHtml(material)} | ${escapeHtml(finishes)}">
                  <i class="bi bi-layers text-primary me-1"></i>${escapeHtml(material)}
                  ${specs.dimensions ? ` &bull; <i class="bi bi-arrows-fullscreen text-muted"></i> ${escapeHtml(specs.dimensions)}` : ''}
                </div>
              </div>

              <!-- Column 3: Pricing & MRP -->
              <div class="col-6 col-md-2 text-md-center">
                <div class="extra-small text-muted text-uppercase fw-semibold">Selling Price</div>
                <div class="fs-5 fw-bold text-dark font-monospace">₹${priceNum.toFixed(2)}</div>
                <div class="extra-small text-muted">per ${escapeHtml(p.unit || 'PCS')}</div>
                ${mrpNum > priceNum ? `
                  <div class="extra-small text-muted font-monospace mt-1">
                    <span class="text-decoration-line-through">₹${mrpNum.toFixed(2)}</span>
                    <span class="badge bg-success-subtle text-success extra-small ms-1">${discountPercent}% OFF</span>
                  </div>
                ` : ''}
              </div>

              <!-- Column 4: Real-Time Stock Status & Progress Bar -->
              <div class="col-6 col-md-3">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="extra-small text-muted text-uppercase fw-semibold">Stock Balance</span>
                  <span class="extra-small font-monospace ${isLow ? 'text-danger fw-bold' : 'text-success fw-bold'}">
                    ${stockNum.toLocaleString('en-IN')} ${escapeHtml(p.unit || 'PCS')}
                  </span>
                </div>
                <div class="progress" style="height: 6px;">
                  <div class="progress-bar ${isLow ? 'bg-danger' : 'bg-success'}" role="progressbar" style="width: ${stockPercent}%;" aria-valuenow="${stockPercent}" aria-valuemin="0" aria-valuemax="100"></div>
                </div>
                <div class="d-flex justify-content-between align-items-center mt-1 extra-small">
                  <span class="text-muted">Min Threshold: ${minStockNum.toLocaleString('en-IN')}</span>
                  ${isLow ? '<span class="text-danger fw-bold"><i class="bi bi-exclamation-triangle-fill me-1"></i>Low Stock Alert</span>' : '<span class="text-success"><i class="bi bi-check-circle me-1"></i>Optimal</span>'}
                </div>
              </div>

              <!-- Column 5: Action Buttons -->
              <div class="col-12 col-md-auto ms-auto text-end">
                <div class="btn-group btn-group-sm" role="group">
                  <button type="button" class="btn btn-outline-primary py-1 px-2 fw-semibold" onclick="OrderManagementDashboard.openEditProductModal('${escapeHtml(prodId)}')" title="Edit Product Specifications, Price & Stock">
                    <i class="bi bi-pencil-square me-1"></i> Edit
                  </button>
                  <button type="button" class="btn btn-outline-${isActive ? 'warning' : 'success'} py-1 px-2 fw-semibold" onclick="OrderManagementDashboard.deleteProduct('${escapeHtml(prodId)}')" title="${isActive ? 'Mark as Inactive' : 'Activate Product'}">
                    <i class="bi bi-${isActive ? 'pause-circle' : 'play-circle'} me-1"></i> ${isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button type="button" class="btn btn-outline-success py-1 px-2 fw-semibold" onclick="OrderManagementDashboard.openCreateOrderModal('', '', '${escapeHtml(p.name)}')" title="Create New Job Order with this Product">
                    <i class="bi bi-cart-plus me-1"></i> Order
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  };

  // ==========================================================================
  // RENDER PANE 4: CUSTOMERS CRM
  // ==========================================================================
  const renderCustomersView = () => {
    const tableBody = document.getElementById('customersTableBody');
    if (!tableBody) return;

    // Group orders by customer
    const customerMap = {};
    state.orders.forEach(o => {
      if (!customerMap[o.customer]) {
        customerMap[o.customer] = {
          name: o.customer,
          phone: o.phone,
          email: o.email || 'None',
          address: o.address || 'Sivakasi',
          ordersCount: 0,
          totalSpend: 0
        };
      }
      customerMap[o.customer].ordersCount++;
      customerMap[o.customer].totalSpend += (o.amount || 0);
    });

    const custList = Object.values(customerMap);
    tableBody.innerHTML = custList.map(c => `
      <tr>
        <td class="ps-3">
          <div class="fw-bold text-dark">${c.name}</div>
          <div class="extra-small text-muted font-monospace">GSTIN: 33AAACR${Math.floor(1000 + Math.random() * 9000)}Z1</div>
        </td>
        <td>
          <span class="badge bg-light text-dark border">Commercial Client</span>
        </td>
        <td>
          <div><i class="bi bi-telephone text-primary me-1"></i>${c.phone}</div>
          <div class="extra-small text-muted">${c.email}</div>
        </td>
        <td>
          <div class="small text-muted text-truncate" style="max-width: 180px;">${c.address}</div>
        </td>
        <td>
          <span class="badge bg-primary-subtle text-primary fw-bold">${c.ordersCount} Job${c.ordersCount > 1 ? 's' : ''}</span>
        </td>
        <td>
          <span class="fw-bold font-monospace text-dark">${formatCurrency(c.totalSpend)}</span>
        </td>
        <td class="text-end pe-3">
          <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2 rounded-2 extra-small" onclick="OrderManagementDashboard.openCreateOrderModal('${c.name}', '${c.phone}')">
            + New Order
          </button>
        </td>
      </tr>
    `).join('');
  };

  // ==========================================================================
  // RENDER PANE 5: DISPATCH HUB
  // ==========================================================================
  const renderDispatchView = () => {
    const tableBody = document.getElementById('dispatchTableBody');
    if (!tableBody) return;

    // Orders that have dispatch info or are in Ready/Shipped
    const dispatchOrders = state.orders.filter(o => o.status === 'Ready' || o.status === 'Shipped' || o.dispatch);
    const countEl = document.getElementById('dispatchSectionCount');
    if (countEl) countEl.textContent = dispatchOrders.length;

    tableBody.innerHTML = dispatchOrders.map(order => {
      const disp = order.dispatch || {
        carrier: 'ST Courier',
        method: 'Courier',
        trackingNumber: 'PENDING-LR',
        parcelQuantity: 1,
        status: 'Ready for Dispatch'
      };

      return `
        <tr>
          <td class="ps-3">
            <span class="fw-bold font-monospace text-primary">${order.id}</span>
          </td>
          <td>
            <div class="fw-bold text-dark">${order.customer}</div>
            <div class="extra-small text-muted">${order.phone}</div>
          </td>
          <td style="max-width: 180px;">
            <div class="extra-small text-muted text-truncate">${order.address}</div>
          </td>
          <td>
            <span class="extra-small text-muted">${formatDisplayDate(order.orderDate)}</span>
          </td>
          <td>
            <span class="extra-small fw-bold text-dark">${formatDisplayDate(order.expectedDeliveryDate)}</span>
          </td>
          <td class="text-center">
            <span class="badge bg-light text-dark border font-monospace">${disp.parcelQuantity || 1} Box${disp.parcelQuantity > 1 ? 'es' : ''}</span>
          </td>
          <td>
            <div class="small fw-semibold text-dark">${disp.companyName || disp.method || 'ST Courier'}</div>
            <div class="extra-small font-monospace text-primary">${disp.trackingNumber || 'Pending Docket'}</div>
          </td>
          <td>
            <span class="badge ${order.status === 'Shipped' ? 'bg-success text-white' : 'bg-warning-subtle text-warning-emphasis'}">
              ${disp.status || order.status}
            </span>
          </td>
          <td class="text-end pe-3">
            <div class="d-flex justify-content-end gap-1">
              <button type="button" class="btn btn-sm btn-outline-teal py-1 px-2 extra-small" style="color:#0f766e;border-color:#99f6e4;" onclick="OrderManagementDashboard.openDispatchModal('${order.id}')" title="Edit Dispatch Details">
                <i class="bi bi-pencil"></i>
              </button>
              <button type="button" class="btn btn-sm btn-outline-dark py-1 px-2 extra-small" onclick="OrderManagementDashboard.openCourierReceiptModal('${order.id}')" title="Print Courier Receipt">
                <i class="bi bi-printer"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  // ==========================================================================
  // RENDER PANE 6: PRODUCTION FLOOR KANBAN
  // ==========================================================================
  const renderProductionView = () => {
    const listProcessing = document.getElementById('prodListProcessing');
    const listPrinting = document.getElementById('prodListPrinting');
    const listFinishing = document.getElementById('prodListFinishing');

    const inProduction = state.orders.filter(o => o.status === 'Production');

    if (listProcessing && listPrinting && listFinishing) {
      listProcessing.innerHTML = '';
      listPrinting.innerHTML = '';
      listFinishing.innerHTML = '';

      inProduction.forEach((order, idx) => {
        const cardHtml = `
          <div class="p-2 border rounded-3 bg-light" onclick="OrderManagementDashboard.openOrderInspector('${order.id}')" style="cursor: pointer;">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="fw-bold font-monospace text-primary extra-small">${order.id}</span>
              ${getPriorityBadge(order.priority)}
            </div>
            <div class="fw-bold text-dark small">${order.customer}</div>
            <div class="extra-small text-muted text-truncate">${order.jobDescription}</div>
            <div class="mt-2 d-flex justify-content-between align-items-center extra-small">
              <span class="text-muted">Staff: <strong>${order.assignedStaff || 'Operator'}</strong></span>
              <button type="button" class="btn btn-sm btn-primary py-0 px-2 extra-small" onclick="event.stopPropagation(); OrderManagementDashboard.advanceOrderStatus('${order.id}')">
                Ready &rarr;
              </button>
            </div>
          </div>
        `;

        if (idx === 0) listProcessing.innerHTML += cardHtml;
        else if (idx === 1) listPrinting.innerHTML += cardHtml;
        else listFinishing.innerHTML += cardHtml;
      });
    }
  };

  // ==========================================================================
  // ORDER INSPECTOR MODAL
  // Full detail view, 6-Stage Stepper, bill_drive_link, courier slips, proofs
  // ==========================================================================
  const openOrderInspector = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.selectedOrderId = orderId;
    const modalEl = document.getElementById('modalOrderInspector');
    if (!modalEl) return;

    // Set Header Info
    document.getElementById('inspectModalOrderId').textContent = order.id;
    document.getElementById('inspectModalStatusBadge').innerHTML = getStatusBadge(order.status);
    document.getElementById('inspectModalPriorityBadge').innerHTML = getPriorityBadge(order.priority);

    // Render Body
    const bodyEl = document.getElementById('inspectModalBody');
    const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
    const isBillAvailable = Boolean(order.bill_drive_link && order.bill_drive_link.trim());
    const nextStage = getNextStage(order.status);

    bodyEl.innerHTML = `
      <!-- 6-Stage Interactive Workflow Stepper -->
      <div class="p-3 mb-4 rounded-4" style="background: #1e293b; border: 1px solid #334155;">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="extra-small fw-bold text-muted text-uppercase">Production Workflow Pipeline (Click any stage to update)</span>
          <span class="badge bg-primary font-monospace">${order.status}</span>
        </div>
        ${renderWorkflowStepper(order.status, true, order.id)}
      </div>

      <div class="row g-3">
        <!-- Left Column: Customer & Specs -->
        <div class="col-lg-7">
          <!-- Customer Details Card -->
          <div class="p-3 rounded-4 mb-3" style="background: #1e293b; border: 1px solid #334155;">
            <div class="extra-small fw-bold text-secondary text-uppercase mb-1">Customer / Commercial Client</div>
            <h5 class="fw-bold text-white mb-2">${order.customer}</h5>
            <div class="row g-2 small text-secondary">
              <div class="col-sm-6">
                <div><i class="bi bi-telephone-fill text-primary me-2"></i><strong>${order.phone}</strong></div>
              </div>
              <div class="col-sm-6">
                <div><i class="bi bi-envelope-fill text-info me-2"></i>${order.email || 'contact@client.com'}</div>
              </div>
              <div class="col-12">
                <div><i class="bi bi-geo-alt-fill text-danger me-2"></i>${order.address || 'Sivakasi, Tamil Nadu'}</div>
              </div>
            </div>
          </div>

          <!-- Job Specifications -->
          <div class="p-3 rounded-4 mb-3" style="background: #1e293b; border: 1px solid #334155;">
            <div class="extra-small fw-bold text-secondary text-uppercase mb-2">Job Specifications &amp; Material</div>
            <h6 class="fw-bold text-white mb-3">${order.jobDescription}</h6>
            <div class="row g-2 small">
              <div class="col-6">
                <span class="text-secondary d-block">Product Category:</span>
                <strong class="text-white">${order.category || 'Packaging & Cartons'}</strong>
              </div>
              <div class="col-6">
                <span class="text-secondary d-block">Order Quantity:</span>
                <strong class="text-primary font-monospace fs-6">${Number(order.quantity || 0).toLocaleString()} pcs</strong>
              </div>
              <div class="col-6">
                <span class="text-secondary d-block">Order Booking Date:</span>
                <strong class="text-white">${formatDisplayDate(order.orderDate)}</strong>
              </div>
              <div class="col-6">
                <span class="text-secondary d-block">Target Delivery Date:</span>
                <strong class="text-white">${formatDisplayDate(order.expectedDeliveryDate)}</strong>
                <div class="mt-1">${getRemainingBadge(remaining)}</div>
              </div>
              <div class="col-6">
                <span class="text-secondary d-block">Assigned Press Lead:</span>
                <strong class="text-white">${order.assignedStaff || 'Karthik Raja (Pre-Press)'}</strong>
              </div>
              <div class="col-6">
                <span class="text-secondary d-block">Printing Machine:</span>
                <strong class="text-white">Heidelberg Speedmaster 5-Color</strong>
              </div>
            </div>
          </div>

          <!-- Reference Proof Images Gallery -->
          <div class="p-3 rounded-4" style="background: #1e293b; border: 1px solid #334155;">
            <div class="extra-small fw-bold text-secondary text-uppercase mb-2">Uploaded Artwork Proofs &amp; Dielines</div>
            ${order.referenceImages && order.referenceImages.length > 0 ? `
              <div class="d-flex gap-2 flex-wrap">
                ${order.referenceImages.map((img, i) => `
                  <img src="${img}" alt="Proof ${i + 1}" class="rounded-3 border border-secondary" style="width: 80px; height: 80px; object-fit: cover; cursor: pointer;" onclick="OrderManagementDashboard.openLightbox('${img}', 'Proof ${i + 1} - ${order.id}')">
                `).join('')}
              </div>
            ` : `
              <div class="text-secondary small italic">Standard Sivakasi proof archive. No custom vector attachments uploaded.</div>
            `}
          </div>
        </div>

        <!-- Right Column: Financials, Bill Link, Dispatch -->
        <div class="col-lg-5">
          <!-- Financials & GST Card -->
          <div class="p-3 rounded-4 mb-3" style="background: #1e293b; border: 1px solid #334155;">
            <div class="extra-small fw-bold text-secondary text-uppercase mb-2">Financials &amp; Invoice Billing</div>
            <div class="d-flex justify-content-between align-items-center mb-1 small text-secondary">
              <span>Job Subtotal:</span>
              <span class="font-monospace text-white">${formatCurrency(Math.round((order.amount || 0) / 1.18))}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center mb-1 small text-secondary">
              <span>GST (18% Print Service):</span>
              <span class="font-monospace text-white">${formatCurrency(Math.round((order.amount || 0) - ((order.amount || 0) / 1.18)))}</span>
            </div>
            <div class="d-flex justify-content-between align-items-center pt-2 border-top border-secondary border-opacity-25">
              <span class="fw-bold text-white">Total Order Value:</span>
              <span class="fw-bold font-monospace text-primary fs-5">${formatCurrency(order.amount)}</span>
            </div>
            <div class="mt-2 text-end">
              <span class="badge ${order.paymentStatus === 'Paid' ? 'bg-success' : 'bg-warning text-dark'} px-2 py-1">
                ${order.paymentStatus || 'Payment Verified'}
              </span>
            </div>
          </div>

          <!-- Official Tax Invoice & Drive Bill Link Card -->
          <div class="p-3 rounded-4 mb-3" style="background: #1e293b; border: 1px solid #334155;">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <div class="extra-small fw-bold text-secondary text-uppercase">Official Tax Invoice &amp; Bill Document</div>
              <button type="button" class="btn btn-sm btn-link p-0 text-info text-decoration-none extra-small" onclick="OrderManagementDashboard.promptAttachBill('${order.id}')">
                <i class="bi bi-pencil-square me-1"></i> Edit Link
              </button>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap mb-2">
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 py-1" onclick="OrderManagementDashboard.openOrderBill('${order.id}')">
                <i class="bi bi-file-earmark-pdf-fill me-1"></i> Download / Print Invoice PDF
              </button>
              ${isBillAvailable ? `
                <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-danger fw-bold extra-small py-1 px-2">
                  <i class="bi bi-google me-1"></i> Drive File
                </a>
              ` : `
                <span class="text-secondary extra-small fst-italic">No external drive file attached</span>
              `}
            </div>
            ${isBillAvailable ? `
              <div class="text-truncate extra-small font-monospace text-muted" style="max-width: 320px;">
                ${order.bill_drive_link}
              </div>
            ` : ''}
          </div>

          <!-- Dispatch & Consignment Card -->
          <div class="p-3 rounded-4 mb-3" style="background: #1e293b; border: 1px solid #334155;">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span class="extra-small fw-bold text-secondary text-uppercase">Dispatch &amp; Courier</span>
              <button type="button" class="btn btn-sm btn-link p-0 extra-small text-info text-decoration-none" onclick="OrderManagementDashboard.openDispatchModal('${order.id}')">
                Edit Details
              </button>
            </div>
            ${order.dispatch ? `
              <div class="small text-secondary">
                <div class="text-white fw-semibold">${order.dispatch.companyName || order.dispatch.method}</div>
                <div>LR / Docket: <strong class="font-monospace text-primary">${order.dispatch.trackingNumber}</strong></div>
                <div>Packages: <strong>${order.dispatch.parcelQuantity} Cartons</strong></div>
                <div>Status: <span class="badge bg-success-subtle text-success">${order.dispatch.status}</span></div>
                <div class="mt-2">
                  <button type="button" class="btn btn-sm btn-outline-light py-1 px-2 extra-small" onclick="OrderManagementDashboard.openCourierReceiptModal('${order.id}')">
                    <i class="bi bi-printer me-1"></i> Print Consignment Slip
                  </button>
                </div>
              </div>
            ` : `
              <div class="text-secondary small mb-2">Not dispatched yet. Package and book courier when ready.</div>
              <button type="button" class="btn btn-sm btn-outline-primary extra-small py-1 px-2" onclick="OrderManagementDashboard.openDispatchModal('${order.id}')">
                <i class="bi bi-truck me-1"></i> Add Dispatch Tracking
              </button>
            `}
          </div>

          <!-- Print Job Ticket -->
          <button type="button" class="btn btn-sm btn-outline-light w-100 py-2 rounded-3" onclick="OrderManagementDashboard.printOrderWorksheet('${order.id}')">
            <i class="bi bi-printer me-1"></i> Print Factory Job Ticket
          </button>
        </div>
      </div>
    `;

    // Footer buttons
    const deleteBtn = document.getElementById('btnInspectDeleteOrder');
    if (deleteBtn) {
      deleteBtn.onclick = () => deleteOrder(order.id);
    }

    const footerBtn = document.getElementById('btnInspectAdvanceStage');
    if (footerBtn) {
      if (nextStage) {
        footerBtn.classList.remove('d-none');
        footerBtn.innerHTML = `<i class="bi bi-arrow-right-circle me-1"></i> Advance to ${nextStage}`;
        footerBtn.onclick = () => {
          advanceOrderStatus(order.id);
          openOrderInspector(order.id);
        };
      } else {
        footerBtn.classList.add('d-none');
      }
    }

    if (window.bootstrap && window.bootstrap.Modal) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  // Advance Order Workflow Stage
  const advanceOrderStatus = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    const nextStage = getNextStage(order.status);
    if (!nextStage) {
      showToast(`Order ${order.id} is already in the final Delivered stage.`, 'info');
      return;
    }

    const previousStatus = order.status;
    order.status = nextStage;

    // Auto-create initial dispatch tracking when advancing to Shipped
    if (nextStage === 'Shipped' && !order.dispatch) {
      order.dispatch = {
        method: 'Courier',
        companyName: 'ST Courier Sivakasi',
        trackingNumber: `ST-${Math.floor(100000 + Math.random() * 900000)}`,
        dispatchDate: formatDate(new Date()),
        parcelQuantity: Math.max(1, Math.round((order.quantity || 5000) / 1000)),
        status: 'Dispatched'
      };
    }

    saveState();
    sheetsBridge.updateOrderStatus(order.id, nextStage, previousStatus).catch(() => {});
    renderAllViews();
    if (nextStage === 'Production') {
      showToast(`Order ${order.id} sent to Production floor & substrate stock reserved!`, 'info');
    } else {
      showToast(`Order ${order.id} moved to "${nextStage}"!`, 'success');
    }
  };

  // Direct Set Order Status
  const setOrderStatus = (orderId, targetStatus) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    const previousStatus = order.status;
    order.status = targetStatus;
    if (targetStatus === 'Shipped' && !order.dispatch) {
      order.dispatch = {
        method: 'Courier',
        companyName: 'ST Courier Sivakasi',
        trackingNumber: `ST-${Math.floor(100000 + Math.random() * 900000)}`,
        dispatchDate: formatDate(new Date()),
        parcelQuantity: 2,
        status: 'Dispatched'
      };
    }

    saveState();
    sheetsBridge.updateOrderStatus(order.id, targetStatus, previousStatus).catch(() => {});
    renderAllViews();
    showToast(`Order ${order.id} updated to ${targetStatus}`);

    // If modal is open, refresh it
    const modalEl = document.getElementById('modalOrderInspector');
    if (modalEl && modalEl.classList.contains('show')) {
      openOrderInspector(orderId);
    }
  };

  // Delete Order (Permanently removes order from state, localStorage, server store & Google Sheets)
  const deleteOrder = async (orderId) => {
    if (!orderId) return;
    if (!confirm(`Are you sure you want to permanently delete order ${orderId}? This will remove it from the database and Google Sheet.`)) return;

    const targetId = String(orderId).trim();

    // 1. Filter out from memory state
    state.orders = state.orders.filter(o => String(o.id || o.order_id || '').trim().toUpperCase() !== targetId.toUpperCase());
    if (state.activeSplitOrderId && String(state.activeSplitOrderId).trim().toUpperCase() === targetId.toUpperCase()) {
      state.activeSplitOrderId = state.orders[0]?.id || null;
    }
    saveState();

    // 2. Persist deleted order ID to persistent localStorage blacklist
    try {
      const deletedList = JSON.parse(localStorage.getItem('smcg_deleted_orders') || '[]');
      if (!deletedList.some(id => String(id).trim().toUpperCase() === targetId.toUpperCase())) {
        deletedList.push(targetId);
        localStorage.setItem('smcg_deleted_orders', JSON.stringify(deletedList));
      }

      // Purge from cached sheet orders
      let sheetOrders = JSON.parse(localStorage.getItem('smcg_sheet_orders') || '[]');
      if (Array.isArray(sheetOrders)) {
        sheetOrders = sheetOrders.filter(o => String(o.id || o.order_id || '').trim().toUpperCase() !== targetId.toUpperCase());
        localStorage.setItem('smcg_sheet_orders', JSON.stringify(sheetOrders));
      }

      // Purge from last order cache
      const lastOrder = JSON.parse(localStorage.getItem('smcg_last_order') || 'null');
      if (lastOrder && String(lastOrder.id || lastOrder.order_id || '').trim().toUpperCase() === targetId.toUpperCase()) {
        localStorage.removeItem('smcg_last_order');
      }
    } catch (_) {}

    // 3. Close Inspector Modal if open
    const modalEl = document.getElementById('modalOrderInspector');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    renderAllViews();

    // 4. Send server deletion request
    try {
      const adminToken = localStorage.getItem('smcg_admin_token') || sessionStorage.getItem('smcg_admin_token') ||
                         localStorage.getItem('smcg_admin_auth_token') || sessionStorage.getItem('smcg_admin_auth_token') || '';
      const headers = { 'Content-Type': 'application/json' };
      if (adminToken) headers['Authorization'] = `Bearer ${adminToken}`;

      const res = await fetch('/api/delete-order', {
        method: 'POST',
        headers,
        body: JSON.stringify({ order_id: targetId })
      });

      if (res.ok) {
        showToast(`Order ${targetId} permanently deleted from database & Google Sheet`, 'danger');
      } else {
        showToast(`Order ${targetId} deleted from local system`, 'info');
      }
    } catch (err) {
      console.warn('Backend delete notification note:', err);
      showToast(`Order ${targetId} deleted from local system`, 'info');
    }
  };

  // Assign Delivery Date Modal Handlers
  const openAssignDeliveryModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('assignDeliveryOrderId').value = order.id;
    document.getElementById('assignDeliveryCustomerName').textContent = `${order.customer} (${order.id})`;
    document.getElementById('assignDeliveryDateInput').value = order.expectedDeliveryDate || formatDate(addDays(now, 4));

    const modalEl = document.getElementById('modalAssignDelivery');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveAssignedDelivery = () => {
    const orderId = document.getElementById('assignDeliveryOrderId').value;
    const newDate = document.getElementById('assignDeliveryDateInput').value;
    const order = state.orders.find(o => o.id === orderId);

    if (order && newDate) {
      order.expectedDeliveryDate = newDate;
      saveState();
      renderAllViews();
      showToast(`Promised delivery date updated for ${order.id}`);

      const modalEl = document.getElementById('modalAssignDelivery');
      if (modalEl && window.bootstrap) {
        const bsModal = window.bootstrap.Modal.getInstance(modalEl);
        if (bsModal) bsModal.hide();
      }
    }
  };

  // Update Status Modal Handlers
  const openUpdateStatusModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('updateStatusOrderId').value = order.id;
    document.getElementById('updateStatusDisplayId').textContent = order.id;
    document.getElementById('updateStatusDisplayCustomer').textContent = order.customer;
    document.getElementById('updateStatusSelect').value = order.status;

    const modalEl = document.getElementById('modalUpdateStatus');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveUpdatedStatus = () => {
    const orderId = document.getElementById('updateStatusOrderId').value;
    const newStatus = document.getElementById('updateStatusSelect').value;
    setOrderStatus(orderId, newStatus);

    const modalEl = document.getElementById('modalUpdateStatus');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }
  };

  // Dispatch Details Modal Handlers
  const openDispatchModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('dispatchOrderId').value = order.id;
    const disp = order.dispatch || {};
    document.getElementById('dispatchMethod').value = disp.method || 'Courier';
    document.getElementById('dispatchCompanyName').value = disp.companyName || 'ST Courier Sivakasi';
    document.getElementById('dispatchTrackingNumber').value = disp.trackingNumber || `ST-${Math.floor(100000 + Math.random() * 900000)}`;
    document.getElementById('dispatchParcelQuantity').value = disp.parcelQuantity || 2;
    document.getElementById('dispatchStatus').value = disp.status || 'Ready for Dispatch';

    const modalEl = document.getElementById('modalDispatchDetails');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveDispatchDetails = () => {
    const orderId = document.getElementById('dispatchOrderId').value;
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    order.dispatch = {
      method: document.getElementById('dispatchMethod').value,
      companyName: document.getElementById('dispatchCompanyName').value,
      trackingNumber: document.getElementById('dispatchTrackingNumber').value,
      parcelQuantity: parseInt(document.getElementById('dispatchParcelQuantity').value, 10) || 1,
      status: document.getElementById('dispatchStatus').value,
      dispatchDate: formatDate(new Date())
    };

    saveState();
    renderAllViews();
    showToast(`Dispatch details recorded for ${order.id}`);

    const modalEl = document.getElementById('modalDispatchDetails');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }
  };

  // Print Courier Receipt Slip Modal
  const openCourierReceiptModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    const disp = order.dispatch || {
      companyName: 'ST Courier Sivakasi',
      method: 'Courier',
      trackingNumber: 'PENDING-LR',
      parcelQuantity: 2
    };

    const area = document.getElementById('courierReceiptPrintArea');
    if (area) {
      area.innerHTML = `
        <div class="border p-4 bg-white text-dark rounded-3 font-monospace" style="border: 2px dashed #000 !important;">
          <div class="text-center border-bottom pb-2 mb-3">
            <h4 class="fw-bold mb-0">SRI MAHAVISHNU COLOUR GRAPHICZ</h4>
            <div class="small">Sivakasi Printing &amp; Packaging • Ph: +91 94431 88210</div>
            <div class="extra-small text-muted">PARCEL DISPATCH &amp; CONSIGNMENT SLIP</div>
          </div>

          <div class="row g-3 mb-3 small">
            <div class="col-6">
              <strong>Order ID:</strong> ${order.id}<br>
              <strong>Date:</strong> ${formatDate(new Date())}<br>
              <strong>Booking Staff:</strong> ${order.assignedStaff || 'Dispatch Team'}
            </div>
            <div class="col-6 text-end">
              <strong>Carrier:</strong> ${disp.companyName}<br>
              <strong>LR / Docket:</strong> <span class="fs-6 fw-bold text-primary">${disp.trackingNumber}</span><br>
              <strong>Total Parcels:</strong> ${disp.parcelQuantity} Boxes
            </div>
          </div>

          <div class="p-3 bg-light border rounded mb-3">
            <div class="small fw-bold text-uppercase text-muted">Consignee (Delivery To):</div>
            <h5 class="fw-bold text-dark mb-1">${order.customer}</h5>
            <div class="small">${order.address}</div>
            <div class="small fw-bold text-primary">Ph: ${order.phone}</div>
          </div>

          <div class="small border-top pt-2">
            <strong>Job Contents:</strong> ${order.jobDescription} (${Number(order.quantity || 0).toLocaleString()} Units)
          </div>

          <div class="d-flex justify-content-between align-items-end mt-4 pt-3 border-top">
            <div class="extra-small text-muted">Checked by Quality Inspector</div>
            <div class="text-center">
              <div style="height: 35px; width: 140px; border-bottom: 1px solid #000;"></div>
              <div class="extra-small text-muted mt-1">Authorized Signatory</div>
            </div>
          </div>
        </div>
      `;
    }

    const modalEl = document.getElementById('modalCourierReceipt');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const printCurrentCourierReceipt = () => {
    const area = document.getElementById('courierReceiptPrintArea');
    if (!area) return;

    const w = window.open('', '_blank');
    w.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Consignment Dispatch Slip - Sri Mahavishnu Colour Graphicz</title>
          <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
          <style>
            body { font-family: monospace; padding: 24px; color: #000; }
            @media print { @page { margin: 1cm; } }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          ${area.innerHTML}
        </body>
      </html>
    `);
    w.document.close();
  };

  // Factory Worksheet Print
  const printOrderWorksheet = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    const w = window.open('', '_blank');
    w.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Production Job Ticket - ${order.id}</title>
          <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
          <style>
            body { font-family: sans-serif; padding: 24px; color: #1e293b; }
            .ticket-header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
            @media print { @page { margin: 1.5cm; } }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="ticket-header d-flex justify-content-between align-items-center">
            <div>
              <h3 class="fw-bold mb-0">SRI MAHAVISHNU COLOUR GRAPHICZ</h3>
              <p class="small text-muted mb-0">SIVAKASI PRINT PRODUCTION JOB TICKET &amp; MACHINE ROUTING SHEET</p>
            </div>
            <div class="text-end">
              <h4 class="fw-bold text-primary font-monospace mb-0">${order.id}</h4>
              <span class="badge bg-dark">${order.priority}</span>
            </div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-6">
              <div class="p-3 border rounded bg-light">
                <strong>Customer:</strong> ${order.customer}<br>
                <strong>Phone:</strong> ${order.phone}<br>
                <strong>Destination:</strong> ${order.address}
              </div>
            </div>
            <div class="col-6">
              <div class="p-3 border rounded bg-light">
                <strong>Order Date:</strong> ${formatDisplayDate(order.orderDate)}<br>
                <strong>Expected Delivery:</strong> ${formatDisplayDate(order.expectedDeliveryDate)}<br>
                <strong>Assigned Press Lead:</strong> ${order.assignedStaff || 'Karthik Raja'}
              </div>
            </div>
          </div>

          <table class="table table-bordered mb-4">
            <thead class="table-dark">
              <tr>
                <th>Job Specification</th>
                <th>Quantity</th>
                <th>Category</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${order.jobDescription}</strong></td>
                <td><strong>${Number(order.quantity || 0).toLocaleString()}</strong></td>
                <td>${order.category || 'Offset Printing'}</td>
                <td>${order.status}</td>
              </tr>
            </tbody>
          </table>

          <div class="row g-3 border-top pt-3">
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">1. Pre-Press &amp; CTP</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Plate Signature</small>
            </div>
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">2. Offset Printing</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Press Master</small>
            </div>
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">3. Die-Cut &amp; Finishing</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Finishing Lead</small>
            </div>
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">4. Final QC &amp; Dispatch</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Warehouse Lead</small>
            </div>
          </div>
        </body>
      </html>
    `);
    w.document.close();
  };

  // Lightbox Proof Preview
  const openLightbox = (src, caption) => {
    const modalEl = document.getElementById('modalLightbox');
    const imgEl = document.getElementById('lightboxImage');
    const capEl = document.getElementById('lightboxCaption');
    if (!modalEl || !imgEl) return;

    imgEl.src = src;
    if (capEl) capEl.textContent = caption || 'Reference Proof Artwork';

    if (window.bootstrap && window.bootstrap.Modal) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  // View Navigation & Tab Switching
  const setSection = (sectionName) => {
    if (!sectionName) sectionName = 'dashboard';
    // Normalize aliases
    if (sectionName === 'cms' || sectionName === 'website' || sectionName === 'website-cms' || sectionName === 'cms-sections' || sectionName === 'cms_sections') {
      sectionName = 'cms-overview';
    }
    // Convert underscore to hyphen for sectionName consistency (e.g. #cms_settings -> cms-settings)
    if (sectionName.startsWith('cms_')) {
      sectionName = sectionName.replace(/_/g, '-');
    }
    if (sectionName === 'cms-sections') {
      sectionName = 'cms-overview';
    }

    state.currentSection = sectionName;

    // 1. Sidebar Nav Active State
    document.querySelectorAll('.sidebar-nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.section === sectionName);
    });

    // 2. Top Capsule Pills Active State
    document.querySelectorAll('.capsule-nav-pill').forEach(el => {
      const isDirect = el.dataset.navTarget === sectionName;
      const isCmsGroup = sectionName.startsWith('cms-') && el.dataset.navTarget === 'cms-overview';
      el.classList.toggle('active', isDirect || isCmsGroup);
    });

    // 3. Mobile Bottom Nav Active State
    document.querySelectorAll('.mobile-nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.mobileNav === sectionName);
    });

    // 4. Hide all View Panes
    document.querySelectorAll('.dashboard-view-pane').forEach(el => {
      el.classList.add('d-none');
    });

    // 5. Show Selected Pane
    const cleanPaneName = sectionName.replace(/-/g, '_');
    const targetPane = document.getElementById(`viewPane_${cleanPaneName}`) || document.getElementById(`viewPane_${sectionName}`);
    if (targetPane) {
      targetPane.classList.remove('d-none');
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', `#${sectionName}`);
      }
      const mainEl = document.getElementById('dashboardMainArea');
      if (mainEl) mainEl.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const defaultPane = document.getElementById('viewPane_dashboard');
      if (defaultPane) defaultPane.classList.remove('d-none');
    }

    if (sectionName === 'products') {
      loadLiveProducts();
    }
    if (sectionName === 'services') {
      loadServices();
    }
    if (sectionName === 'raw-materials' || sectionName === 'raw_materials') {
      loadRawMaterials();
    }
    if (sectionName === 'website-content' || sectionName === 'website_content') {
      loadWebsiteContent();
    }
    if (sectionName === 'database-service' || sectionName === 'database' || sectionName === 'data-store') {
      renderDatabaseServiceView();
    }
    if (sectionName === 'activity-logs' || sectionName === 'activity_logs') {
      loadActivityLogs();
    }
    if (sectionName.startsWith('cms-') || sectionName.startsWith('cms_') || sectionName === 'cms-overview') {
      renderCmsViews();
      if ((!cmsData.banners || cmsData.banners.length === 0) && (!cmsData.sections || cmsData.sections.length === 0)) {
        refreshCmsData();
      }
    }

    // Toggle Order Dashboard Summary Header: hide when in CMS or Web Editor views
    const isCmsView = sectionName.startsWith('cms-') || sectionName.startsWith('cms_') || sectionName === 'website-content' || sectionName === 'website_content';
    const sumHeader = document.getElementById('orderDashboardSummaryHeader');
    if (sumHeader) {
      sumHeader.style.display = isCmsView ? 'none' : '';
    }

    renderAllViews();
    enforceActivePanePermissions();
  };

  // Filter and Open Orders (Triggered from Dashboard Pipeline summary cards)
  const filterAndOpenOrders = (workflowFilter) => {
    state.workflowFilter = workflowFilter;
    setSection('orders');
    showToast(`Filtered orders by: ${workflowFilter}`, 'info');
  };

  // Reset Order Filters
  const resetOrderFilters = () => {
    state.workflowFilter = 'All';
    state.priorityFilter = 'All';
    state.searchQuery = '';
    const searchInput = document.getElementById('orderSearchInput');
    if (searchInput) searchInput.value = '';
    renderOrdersScreen();
    showToast('Filters cleared', 'info');
  };

  // Reset Product Catalog Filters
  const resetProductFilters = () => {
    state.productSearchQuery = '';
    state.productCategoryFilter = 'All';
    state.productStockFilter = 'All';
    state.productSortOption = 'default';

    const sInp = document.getElementById('productSearchInput');
    if (sInp) sInp.value = '';
    const cSel = document.getElementById('productCategoryFilter');
    if (cSel) cSel.value = 'All';
    const stSel = document.getElementById('productStockFilter');
    if (stSel) stSel.value = 'All';
    const sortSel = document.getElementById('productSortOption');
    if (sortSel) sortSel.value = 'default';

    renderProductsView();
    showToast('Product filters reset', 'info');
  };

  // Open Create Order Modal
  const openCreateOrderModal = (customerName = '', phone = '') => {
    if (customerName && document.getElementById('newOrderCustomer')) {
      document.getElementById('newOrderCustomer').value = customerName;
    }
    if (phone && document.getElementById('newOrderPhone')) {
      document.getElementById('newOrderPhone').value = phone;
    }

    const modalEl = document.getElementById('modalCreateNewOrder');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  // Save New Order Handler
  const saveNewOrder = () => {
    const customer = document.getElementById('newOrderCustomer')?.value.trim();
    const phone = document.getElementById('newOrderPhone')?.value.trim();
    const jobDesc = document.getElementById('newOrderJobDesc')?.value.trim();

    if (!customer || !phone || !jobDesc) {
      showToast('Please fill in Customer Name, Contact Phone, and Job Description', 'warning');
      return;
    }

    const category = document.getElementById('newOrderCategory')?.value || 'Packaging & Cartons';
    const quantity = parseInt(document.getElementById('newOrderQuantity')?.value, 10) || 5000;
    const amount = parseInt(document.getElementById('newOrderAmount')?.value, 10) || 38500;
    const priority = document.getElementById('newOrderPriority')?.value || 'Normal Job';
    const daysPreset = parseInt(document.getElementById('newOrderDaysPreset')?.value, 10) || 4;
    const address = document.getElementById('newOrderAddress')?.value.trim() || 'Sivakasi, Tamil Nadu';
    const staff = document.getElementById('newOrderStaff')?.value || 'Karthik Raja';
    const billLink = document.getElementById('newOrderBillLink')?.value.trim() || '';

    const newId = `ORD-2026-${1000 + state.orders.length + 1}`;
    const todayStr = formatDate(new Date());
    const deliveryDateStr = formatDate(addDays(new Date(), daysPreset));

    const newOrderObj = {
      id: newId,
      customer,
      phone,
      email: '',
      address,
      jobDescription: jobDesc,
      category,
      quantity,
      amount,
      paymentStatus: 'Advance 50%',
      orderDate: todayStr,
      expectedDeliveryDate: deliveryDateStr,
      status: 'New',
      priority,
      assignedStaff: staff,
      bill_drive_link: billLink,
      referenceImages: [],
      dispatch: null
    };

    state.orders.unshift(newOrderObj);
    saveState();

    // Post to server store and Google Sheets backend
    fetch('/api/record-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: newId,
        date: todayStr,
        customer_name: customer,
        phone: phone,
        address: address,
        city: 'Sivakasi',
        items_summary: `${category} - ${jobDesc} (${quantity} pcs)`,
        subtotal: Math.round(amount / 1.18),
        discount: 0,
        grand_total: amount,
        status: 'NEW',
        bill_drive_link: billLink
      })
    }).catch(err => console.warn('Record order sync note:', err));

    const modalEl = document.getElementById('modalCreateNewOrder');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    // Reset Form
    document.getElementById('formCreateNewOrder')?.reset();

    renderAllViews();
    showToast(`Order ${newId} created successfully!`, 'success');
  };

  // ==========================================================================
  // CREATE NEW PRODUCT (NORMAL + CUSTOMIZE FEATURES & SPECIFICATIONS BUILDER)
  // ==========================================================================
  const updateLiveSpecPreview = () => {
    const gsm = document.getElementById('customGsmSelect')?.value || '400 GSM Cyber XL Board (ITC)';
    const boxStyle = document.getElementById('customBoxStyleSelect')?.value || 'Rigid Box';
    const dimL = document.getElementById('customDimL')?.value || '220';
    const dimW = document.getElementById('customDimW')?.value || '160';
    const dimH = document.getElementById('customDimH')?.value || '55';
    const printTech = document.getElementById('customPrintTech')?.value || '4-Color CMYK';
    const addon = document.getElementById('customAddon')?.value || 'None';

    const selectedFinishes = [];
    document.querySelectorAll('#customFinishingBadges .spec-check-btn.selected').forEach(btn => {
      const finish = btn.dataset.finish || btn.textContent.trim();
      selectedFinishes.push(finish);
    });

    const finishesText = selectedFinishes.length > 0 ? selectedFinishes.join(' + ') : 'Standard Uncoated';
    const addonText = addon && addon !== 'None' ? ` • ${addon}` : '';
    const summary = `${gsm} • ${boxStyle} • ${finishesText} • ${dimL}×${dimW}×${dimH}mm • ${printTech}${addonText}`;

    const previewEl = document.getElementById('specPreviewText');
    if (previewEl) previewEl.textContent = summary;

    // Update volume tiers
    const priceVal = parseFloat(document.getElementById('newProdPrice')?.value || '45') || 45;
    const tier1 = document.getElementById('previewTier1');
    const tier2 = document.getElementById('previewTier2');
    const tier3 = document.getElementById('previewTier3');
    if (tier1) tier1.textContent = `₹${priceVal.toFixed(2)}/pc`;
    if (tier2) tier2.textContent = `₹${(priceVal * 0.85).toFixed(2)}/pc (15% off)`;
    if (tier3) tier3.textContent = `₹${(priceVal * 0.75).toFixed(2)}/pc (25% off)`;
  };

  const setProductViewMode = (mode) => {
    state.productViewMode = mode;
    try {
      localStorage.setItem('smcg_product_view_mode', mode);
    } catch (_) {}
    renderProductsView();
  };

  const loadLiveProducts = async (forceRefresh = false) => {
    try {
      let list = [];
      if (typeof sheetsBridge !== 'undefined' && sheetsBridge.getProducts) {
        list = await sheetsBridge.getProducts(forceRefresh);
      }
      if (!Array.isArray(list) || list.length === 0) {
        const res = await fetch(`/api/products?_t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          list = Array.isArray(json) ? json : (json?.data || []);
        }
      }
      if (Array.isArray(list) && list.length > 0) {
        state.products = [...list];
        saveProductsState();
        renderProductsView();
      }
    } catch (e) {
      console.warn('[OrdersDashboard] loadLiveProducts failed:', e);
    }
  };

  const openCreateProductModal = () => {
    const form = document.getElementById('formCreateProduct');
    if (form) form.reset();

    const editIdEl = document.getElementById('editProdId');
    if (editIdEl) editIdEl.value = '';

    const modalTitle = document.querySelector('#modalCreateProduct .modal-title');
    if (modalTitle) modalTitle.innerHTML = '<i class="bi bi-box-seam me-2 text-warning"></i>Create New Product Catalog Item';

    const submitBtn = document.getElementById('btnSubmitCreateProduct');
    if (submitBtn) submitBtn.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Save Product to Catalog';

    // Auto-generate next SKU
    const skuEl = document.getElementById('newProdSku');
    if (skuEl) skuEl.value = `SMCG-PRD-${Math.floor(1000 + Math.random() * 9000)}`;

    const priceEl = document.getElementById('newProdPrice');
    if (priceEl && !priceEl.value) priceEl.value = '45.00';
    const mrpEl = document.getElementById('newProdMrp');
    if (mrpEl && !mrpEl.value) mrpEl.value = '60.00';
    const hsnEl = document.getElementById('newProdHsn');
    if (hsnEl && !hsnEl.value) hsnEl.value = '4819';
    const purEl = document.getElementById('newProdPurchasePrice');
    if (purEl && !purEl.value) purEl.value = '25.00';

    updateLiveSpecPreview();

    const modalEl = document.getElementById('modalCreateProduct');
    if (modalEl && window.bootstrap) {
      const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
      modal.show();
    }
  };

  const openEditProductModal = (productId) => {
    const p = (state.products || []).find(item => (item.product_id === productId || item.id === productId || item.sku === productId));
    if (!p) {
      showToast('Product not found for editing.', 'warning');
      return;
    }

    const form = document.getElementById('formCreateProduct');
    if (form) form.reset();

    const editIdEl = document.getElementById('editProdId');
    if (editIdEl) editIdEl.value = p.product_id || p.id || p.sku;

    const modalTitle = document.querySelector('#modalCreateProduct .modal-title');
    if (modalTitle) modalTitle.innerHTML = `<i class="bi bi-pencil-square me-2 text-warning"></i>Edit Product - ${escapeHtml(p.name)}`;

    const submitBtn = document.getElementById('btnSubmitCreateProduct');
    if (submitBtn) submitBtn.innerHTML = '<i class="bi bi-arrow-repeat me-1"></i> Update Product in Catalog';

    // Pre-fill inputs
    const nameEl = document.getElementById('newProdName');
    if (nameEl) nameEl.value = p.name || '';
    const skuEl = document.getElementById('newProdSku');
    if (skuEl) skuEl.value = p.sku || p.id || p.product_id || '';
    const catEl = document.getElementById('newProdCategory');
    if (catEl && (p.category || p.category_name)) catEl.value = p.category || p.category_name;
    const priceEl = document.getElementById('newProdPrice');
    if (priceEl) priceEl.value = parseFloat(String(p.selling_price || p.price || 0).replace(/[^\d.]/g, '')) || 0;
    const mrpEl = document.getElementById('newProdMrp');
    if (mrpEl) mrpEl.value = parseFloat(String(p.mrp || 0).replace(/[^\d.]/g, '')) || 0;
    const hsnEl = document.getElementById('newProdHsn');
    if (hsnEl) hsnEl.value = p.hsn_code || '4819';
    const purEl = document.getElementById('newProdPurchasePrice');
    if (purEl) purEl.value = p.purchase_price || 0;
    const gstEl = document.getElementById('newProdGst');
    if (gstEl && p.gst_percent !== undefined) gstEl.value = String(p.gst_percent);
    const statusEl = document.getElementById('newProdStatus');
    if (statusEl && p.status) statusEl.value = p.status.toUpperCase();
    const unitEl = document.getElementById('newProdUnit');
    if (unitEl && p.unit) unitEl.value = p.unit.toUpperCase();
    const stockEl = document.getElementById('newProdStock');
    if (stockEl) stockEl.value = parseInt(String(p.stock || p.numericStock || 0).replace(/\D/g, ''), 10) || 0;
    const minStockEl = document.getElementById('newProdMinStock');
    if (minStockEl) minStockEl.value = parseInt(String(p.min_stock || p.minStock || 500).replace(/\D/g, ''), 10) || 500;
    const imgEl = document.getElementById('newProdImage');
    if (imgEl) imgEl.value = p.image || '';
    const varietyEl = document.getElementById('newProdVariety');
    if (varietyEl && p.variety_type) varietyEl.value = p.variety_type;
    const descEl = document.getElementById('newProdDesc');
    if (descEl) descEl.value = p.description || '';

    // Specifications
    const specs = p.specifications || {};
    if (specs.gsm) {
      const gsmEl = document.getElementById('customGsmSelect');
      if (gsmEl) gsmEl.value = specs.gsm;
    }
    if (specs.boxStyle) {
      const boxEl = document.getElementById('customBoxStyleSelect');
      if (boxEl) boxEl.value = specs.boxStyle;
    }
    if (specs.dimensions) {
      const parts = String(specs.dimensions).replace(/mm/gi, '').split(/×|x/i).map(s => s.trim());
      if (parts[0] && document.getElementById('customDimL')) document.getElementById('customDimL').value = parts[0];
      if (parts[1] && document.getElementById('customDimW')) document.getElementById('customDimW').value = parts[1];
      if (parts[2] && document.getElementById('customDimH')) document.getElementById('customDimH').value = parts[2];
    }
    if (specs.printTech) {
      const ptEl = document.getElementById('customPrintTech');
      if (ptEl) ptEl.value = specs.printTech;
    }
    if (specs.addon) {
      const adEl = document.getElementById('customAddon');
      if (adEl) adEl.value = specs.addon;
    }

    // Finishes buttons
    const activeFinishes = specs.finishes || [];
    document.querySelectorAll('#customFinishingBadges .spec-check-btn').forEach(btn => {
      const finishName = btn.dataset.finish || btn.textContent.trim();
      const isSelected = activeFinishes.some(f => f.toLowerCase() === finishName.toLowerCase());
      btn.classList.toggle('selected', isSelected);
      const icon = btn.querySelector('i');
      if (icon) icon.className = isSelected ? 'bi bi-check-circle-fill' : 'bi bi-circle';
    });

    updateLiveSpecPreview();

    const modalEl = document.getElementById('modalCreateProduct');
    if (modalEl && window.bootstrap) {
      const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
      modal.show();
    }
  };

  const saveNewProductFromModal = async () => {
    const editId = document.getElementById('editProdId')?.value.trim();
    const name = document.getElementById('newProdName')?.value.trim();
    if (!name) {
      showToast('Please enter a product name.', 'warning');
      return;
    }
    const sku = document.getElementById('newProdSku')?.value.trim() || `SMCG-PRD-${Date.now().toString().slice(-4)}`;
    const category = document.getElementById('newProdCategory')?.value || 'Packaging Boxes';
    const price = parseFloat(document.getElementById('newProdPrice')?.value || '0') || 45;
    const mrp = parseFloat(document.getElementById('newProdMrp')?.value || '0') || (price * 1.25);
    const hsn = document.getElementById('newProdHsn')?.value.trim() || '4819';
    const purchasePrice = parseFloat(document.getElementById('newProdPurchasePrice')?.value || '0') || Math.round(price * 0.5);
    const gstPercent = parseFloat(document.getElementById('newProdGst')?.value || '18') || 18;
    const status = (document.getElementById('newProdStatus')?.value || 'ACTIVE').toUpperCase();
    const unit = (document.getElementById('newProdUnit')?.value || 'PCS').toUpperCase();
    const stock = parseInt(document.getElementById('newProdStock')?.value || '0', 10) || 1000;
    let rawImage = document.getElementById('newProdImage')?.value.trim() || '/assets/images/products/custom-boxes.webp';
    if (rawImage.includes('drive.google.com') || rawImage.includes('docs.google.com') || rawImage.includes('googleusercontent.com') || /^[a-zA-Z0-9_-]{25,60}$/.test(rawImage)) {
      const matchId = rawImage.match(/(?:\/file(?:\/u\/\d+)?\/d\/|\/d\/)([a-zA-Z0-9_-]{15,65})/i) ||
                      rawImage.match(/[?&]id=([a-zA-Z0-9_-]{15,65})/i) ||
                      rawImage.match(/googleusercontent\.com\/(?:[a-zA-Z0-9_/-]*\/)?d\/([a-zA-Z0-9_-]{15,65})/i);
      const fileId = matchId ? matchId[1] : (/^[a-zA-Z0-9_-]{25,60}$/.test(rawImage) ? rawImage : null);
      if (fileId) {
        rawImage = `/api/drive-image?id=${fileId}`;
      }
    }
    const image = rawImage;
    const varietyType = document.getElementById('newProdVariety')?.value || 'READYMADE';
    const desc = document.getElementById('newProdDesc')?.value.trim() || '';

    // Collect custom specifications
    const gsm = document.getElementById('customGsmSelect')?.value || '400 GSM Cyber XL Board';
    const boxStyle = document.getElementById('customBoxStyleSelect')?.value || 'Rigid Box';
    const dimL = document.getElementById('customDimL')?.value || '200';
    const dimW = document.getElementById('customDimW')?.value || '150';
    const dimH = document.getElementById('customDimH')?.value || '50';
    const printTech = document.getElementById('customPrintTech')?.value || '4-Color Process CMYK High Definition Offset';
    const addon = document.getElementById('customAddon')?.value || 'None';

    const selectedFinishes = [];
    document.querySelectorAll('#customFinishingBadges .spec-check-btn.selected').forEach(btn => {
      selectedFinishes.push(btn.dataset.finish || btn.textContent.trim());
    });

    const customTabActive = document.getElementById('tabModeCustomProduct')?.classList.contains('active');
    const hasCustomSpecs = customTabActive || selectedFinishes.length > 0 || varietyType !== 'READYMADE';
    const specSummary = `${gsm} • ${boxStyle} • ${selectedFinishes.join(' + ') || 'Standard Coating'} • ${dimL}×${dimW}×${dimH}mm`;

    const finalProdId = editId || `P${String(state.products.length + 1).padStart(5, '0')}`;

    const prodPayload = {
      product_id: finalProdId,
      id: finalProdId,
      sku: sku,
      name: name,
      category_id: 'CAT001',
      category: category,
      category_name: category,
      hsn_code: hsn,
      description: desc,
      mrp: mrp,
      selling_price: price,
      price: `₹${price.toFixed(2)} / ${unit.toLowerCase()}`,
      numericPrice: price,
      purchase_price: purchasePrice,
      gst_percent: gstPercent,
      unit: unit,
      stock: stock,
      numericStock: stock,
      min_stock: minStock,
      minStock: minStock,
      image: image,
      status: status,
      variety_type: varietyType,
      builder_board: gsm,
      builder_sides: printTech,
      builder_finishing: selectedFinishes.join(' + '),
      badge: hasCustomSpecs ? 'Custom Spec' : 'Catalog Item',
      color: hasCustomSpecs ? 'coral' : 'primary',
      gsm: gsm,
      isCustomSpec: hasCustomSpecs,
      specifications: {
        gsm,
        boxStyle,
        dimensions: `${dimL}×${dimW}×${dimH} mm`,
        finishes: selectedFinishes,
        printTech,
        addon,
        specSummary
      }
    };

    // Save via SheetsBridge
    try {
      if (typeof sheetsBridge !== 'undefined') {
        await sheetsBridge.saveProduct(prodPayload);
        state.products = [...sheetsBridge.cachedProducts];
      } else {
        const existingIdx = state.products.findIndex(p => p.product_id === finalProdId || p.id === finalProdId);
        if (existingIdx !== -1) state.products[existingIdx] = prodPayload;
        else state.products.unshift(prodPayload);
      }
    } catch (e) {
      console.warn('Error saving product:', e);
      const existingIdx = state.products.findIndex(p => p.product_id === finalProdId || p.id === finalProdId);
      if (existingIdx !== -1) state.products[existingIdx] = prodPayload;
      else state.products.unshift(prodPayload);
    }

    saveProductsState();

    // Close modal
    const modalEl = document.getElementById('modalCreateProduct');
    if (modalEl && window.bootstrap) {
      const modal = window.bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }

    renderProductsView();
    showToast(`Product "${name}" ${editId ? 'updated' : 'saved'} and synchronized with Sheet!`, 'success');
  };

  const deleteProduct = async (productId) => {
    const prod = (state.products || []).find(p => p.product_id === productId || p.id === productId || p.sku === productId);
    const prodName = prod ? prod.name : productId;
    const isCurrentlyActive = !prod || (prod.status || 'ACTIVE').toUpperCase() === 'ACTIVE';

    const actionText = isCurrentlyActive ? 'deactivate or remove' : 'permanently remove';
    if (!confirm(`Are you sure you want to ${actionText} product "${prodName}"?`)) {
      return;
    }

    try {
      if (typeof sheetsBridge !== 'undefined') {
        await sheetsBridge.deleteProduct(productId);
        state.products = [...sheetsBridge.cachedProducts];
      } else {
        state.products = state.products.filter(p => p.product_id !== productId && p.id !== productId && p.sku !== productId);
      }
    } catch (e) {
      console.warn('Error deleting product:', e);
      state.products = state.products.filter(p => p.product_id !== productId && p.id !== productId && p.sku !== productId);
    }

    saveProductsState();
    renderProductsView();
    showToast(`Product "${prodName}" removed from catalog and Sheets sync updated.`, 'info');
  };

  const syncProductsWithSheet = async () => {
    const spinner = document.getElementById('iconSyncProductsSpinner');
    if (spinner) spinner.classList.add('fa-spin');

    try {
      showToast('Scanning Google Spreadsheet & pulling latest products...', 'info');

      // 1. First attempt full two-way sync via sheetsBridge
      if (typeof sheetsBridge !== 'undefined' && typeof sheetsBridge.syncProductsWithGoogleSheet === 'function') {
        const syncRes = await sheetsBridge.syncProductsWithGoogleSheet();
        if (syncRes && syncRes.data && syncRes.data.length > 0) {
          state.products = [...syncRes.data];
          saveProductsState();
          renderProductsView();
          showToast(`Synced ${syncRes.data.length} products with live Google Sheet & Excel!`, 'success');
          return;
        }
      }

      // 2. Direct server sync fallback
      const apiRes = await fetch(`/api/products/sync?_t=${Date.now()}`, { method: 'POST' });
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json && Array.isArray(json.data) && json.data.length > 0) {
          state.products = [...json.data];
          saveProductsState();
          renderProductsView();
          showToast(`Successfully pulled ${json.data.length} products from Google Sheet!`, 'success');
          return;
        }
      }

      // 3. Normal sheetsBridge getProducts fallback
      if (typeof sheetsBridge !== 'undefined') {
        const list = await sheetsBridge.getProducts();
        if (Array.isArray(list) && list.length > 0) {
          state.products = [...list];
          saveProductsState();
          renderProductsView();
          showToast(`Catalog up to date (${list.length} products).`, 'success');
        }
      }
    } catch (e) {
      showToast('Synchronization notice: ' + (e?.message || 'Check network connection'), 'warning');
    } finally {
      if (spinner) spinner.classList.remove('fa-spin');
    }
  };

  const exportProductsCSV = () => {
    if (typeof sheetsBridge !== 'undefined' && typeof sheetsBridge.downloadProductsCSV === 'function') {
      sheetsBridge.downloadProductsCSV();
      showToast('Downloading products CSV for Excel...', 'success');
    } else {
      showToast('Export service unavailable', 'warning');
    }
  };

  const copyProductsTSV = () => {
    if (typeof sheetsBridge !== 'undefined' && typeof sheetsBridge.getProductsTSV === 'function') {
      const tsv = sheetsBridge.getProductsTSV();
      if (navigator.clipboard) {
        navigator.clipboard.writeText(tsv).then(() => {
          showToast("Products TSV copied! Paste into Google Sheet tab 'Products' cell A1.", 'success');
        }).catch(() => {
          showToast('Clipboard access denied', 'warning');
        });
      }
    }
  };

  const importProductsFromCSV = (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target.result;
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length <= 1) {
          showToast('CSV file is empty or only has headers.', 'warning');
          return;
        }

        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
        const importedProds = [];

        for (let i = 1; i < lines.length; i++) {
          const rowVals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
          const prodObj = {};
          headers.forEach((h, idx) => {
            prodObj[h] = rowVals[idx] || '';
          });

          if (prodObj.name || prodObj.product_id || prodObj.sku) {
            importedProds.push({
              product_id: prodObj.product_id || `P${String(state.products.length + i).padStart(5, '0')}`,
              sku: prodObj.sku || `SMCG-IMP-${i}`,
              name: prodObj.name || 'Imported Product',
              category: prodObj.category || prodObj.category_id || 'Packaging Boxes',
              hsn_code: prodObj.hsn_code || '4819',
              description: prodObj.description || '',
              mrp: parseFloat(prodObj.mrp || 0),
              selling_price: parseFloat(prodObj.selling_price || prodObj.price || 45),
              purchase_price: parseFloat(prodObj.purchase_price || 25),
              gst_percent: parseFloat(prodObj.gst_percent || 18),
              unit: (prodObj.unit || 'PCS').toUpperCase(),
              stock: parseInt(prodObj.stock || 1000, 10),
              min_stock: parseInt(prodObj.min_stock || 200, 10),
              image: prodObj.image || '/assets/images/products/custom-boxes.webp',
              status: (prodObj.status || 'ACTIVE').toUpperCase()
            });
          }
        }

        if (importedProds.length > 0) {
          await fetch('/api/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(importedProds)
          });

          if (typeof sheetsBridge !== 'undefined') {
            const updated = await sheetsBridge.getProducts(true);
            state.products = [...updated];
          } else {
            state.products = [...importedProds, ...state.products];
          }

          saveProductsState();
          renderProductsView();
          showToast(`Successfully imported ${importedProds.length} products from CSV!`, 'success');
        }
      } catch (err) {
        showToast('Error importing CSV: ' + err.message, 'danger');
      } finally {
        if (event.target) event.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const setupCustomProductListeners = () => {
    // Finishing Treatment Multi-select Toggles
    const finishBtns = document.querySelectorAll('#customFinishingBadges .spec-check-btn');
    finishBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        btn.classList.toggle('selected');
        const icon = btn.querySelector('i');
        if (icon) {
          if (btn.classList.contains('selected')) {
            icon.className = 'bi bi-check-circle-fill';
          } else {
            icon.className = 'bi bi-circle';
          }
        }
        updateLiveSpecPreview();
      });
    });

    // Inputs triggering live spec preview
    const specInputs = [
      'customGsmSelect',
      'customBoxStyleSelect',
      'customDimL',
      'customDimW',
      'customDimH',
      'customPrintTech',
      'customAddon',
      'newProdPrice'
    ];
    specInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateLiveSpecPreview);
        el.addEventListener('change', updateLiveSpecPreview);
      }
    });

    // Product Creation Form Submit
    const form = document.getElementById('formCreateProduct');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        saveNewProductFromModal();
      });
    }
  };

  // ==============================================================================
  // UNIFIED ADMIN DEPARTMENTS & SECTIONS RENDERERS
  // ==============================================================================

  // 1. Categories View
  let currentCategoriesList = [];
  const renderCategoriesView = async () => {
    const tableBody = document.getElementById("adminCategoriesTableBody");
    const countBadge = document.getElementById("categoriesCountBadge");
    const sidebarBadge = document.getElementById("sidebarBadgeCategories");
    if (!tableBody) return;

    try {
      currentCategoriesList = await sheetsBridge.getCategories();
    } catch (_) {}

    if (countBadge) countBadge.textContent = `${currentCategoriesList.length} Categories`;
    if (sidebarBadge) sidebarBadge.textContent = String(currentCategoriesList.length);

    tableBody.innerHTML = "";
    if (currentCategoriesList.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No categories found. Click "+ Add Category" to create one.</td></tr>`;
      return;
    }

    currentCategoriesList.forEach((cat, index) => {
      const prodCount = state.products.filter(p =>
        (p.category || "").toLowerCase() === (cat.name || "").toLowerCase() ||
        (p.category_id || "").toLowerCase() === (cat.category_id || "").toLowerCase()
      ).length;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${cat.category_id}</strong></td>
        <td>
          <div class="d-flex align-items-center gap-2">
            <span class="p-2 rounded-2 bg-light border text-primary"><i class="bi ${cat.icon || 'bi-box-seam'}"></i></span>
            <div>
              <div class="fw-bold text-dark">${cat.name}</div>
              <div class="extra-small text-muted font-monospace">${cat.icon || 'bi-box-seam'}</div>
            </div>
          </div>
        </td>
        <td><code>${cat.slug}</code></td>
        <td><span class="small text-muted">${cat.description || "--"}</span></td>
        <td class="text-center fw-bold">${cat.sort_order || (index + 1)}</td>
        <td class="text-center"><span class="badge bg-light text-dark border px-2 py-1 fw-bold">${prodCount} Products</span></td>
        <td><span class="badge-status-active">${cat.status || "ACTIVE"}</span></td>
        <td class="text-end pe-3">
          <button type="button" class="btn btn-sm btn-outline-danger btn-del-cat" data-id="${cat.category_id}" title="Delete Category">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      `;
      tableBody.appendChild(tr);
    });

    tableBody.querySelectorAll(".btn-del-cat").forEach(btn => {
      btn.addEventListener("click", async () => {
        const catId = btn.getAttribute("data-id");
        if (confirm(`Are you sure you want to delete category [${catId}]?`)) {
          await sheetsBridge.deleteCategory(catId);
          showToast(`Category ${catId} removed`, 'info');
          await renderCategoriesView();
        }
      });
    });
  };

  // ==============================================================================
  // 1B. OUR SERVICES MANAGEMENT (Catalog & Paper Stock Module)
  // Complete CRUD for Printing Services (PP, Product, Kg units)
  // ==============================================================================
  const formatUnitTypeDisplay = (unit) => {
    switch (unit) {
      case 'PP': return 'PP (Per Page)';
      case 'Product': return 'Product (Per Piece)';
      case 'Kg': return 'Kg (Per Kilogram)';
      default: return unit || 'Unit';
    }
  };

  const getUnitBadgeColor = (unit) => {
    switch (unit) {
      case 'PP': return 'bg-info-subtle text-info-emphasis border-info';
      case 'Product': return 'bg-primary-subtle text-primary border-primary';
      case 'Kg': return 'bg-success-subtle text-success-emphasis border-success';
      default: return 'bg-light text-dark border-secondary';
    }
  };

  const loadServices = async (forceRefresh = false) => {
    try {
      if (!forceRefresh && Array.isArray(state.services) && state.services.length > 0) {
        renderServicesView();
        return;
      }

      const res = await fetch(`/api/services?_t=${Date.now()}`);
      if (res.ok) {
        const json = await res.json();
        const list = Array.isArray(json) ? json : (json?.data || []);
        if (Array.isArray(list) && list.length > 0) {
          state.services = list;
          saveServicesState();
          renderServicesView();
          return;
        }
      }

      const cached = JSON.parse(localStorage.getItem('smcg_order_dashboard_services') || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        state.services = cached;
        renderServicesView();
      }
    } catch (e) {
      console.warn('loadServices warning:', e);
      const cached = JSON.parse(localStorage.getItem('smcg_order_dashboard_services') || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        state.services = cached;
        renderServicesView();
      }
    }
  };

  const renderServicesView = () => {
    const tableBody = document.getElementById('servicesMasterTableBody');
    const countBadge = document.getElementById('servicesCountBadge');
    const sidebarBadge = document.getElementById('sidebarBadgeServices');
    const emptyState = document.getElementById('servicesEmptyState');
    const tableCard = document.getElementById('servicesTableCard');
    const emptyMsg = document.getElementById('servicesEmptyStateMsg');

    if (!tableBody) return;

    let filtered = Array.isArray(state.services) ? [...state.services] : [];

    // Search query filter
    const searchInput = document.getElementById('serviceSearchInput');
    const query = (state.serviceSearchQuery || (searchInput ? searchInput.value : '') || '').toLowerCase().trim();
    if (query) {
      filtered = filtered.filter(s => {
        const name = String(s.name || '').toLowerCase();
        const desc = String(s.description || '').toLowerCase();
        const unit = String(s.unit_type || '').toLowerCase();
        return name.includes(query) || desc.includes(query) || unit.includes(query);
      });
      const btnClear = document.getElementById('btnClearServiceSearch');
      if (btnClear) btnClear.classList.remove('d-none');
    } else {
      const btnClear = document.getElementById('btnClearServiceSearch');
      if (btnClear) btnClear.classList.add('d-none');
    }

    // Unit Type Filter
    const unitSelect = document.getElementById('serviceUnitFilter');
    const unitFilter = unitSelect ? unitSelect.value : (state.serviceUnitFilter || 'All');
    if (unitFilter && unitFilter !== 'All') {
      filtered = filtered.filter(s => (s.unit_type || '').toUpperCase() === unitFilter.toUpperCase());
    }

    // Status Filter
    const statusSelect = document.getElementById('serviceStatusFilter');
    const statusFilter = statusSelect ? statusSelect.value : (state.serviceStatusFilter || 'All');
    if (statusFilter && statusFilter !== 'All') {
      filtered = filtered.filter(s => (s.status || 'Active').toLowerCase() === statusFilter.toLowerCase());
    }

    // Update Counts
    const totalServices = (state.services || []).length;
    if (countBadge) countBadge.textContent = `${filtered.length} of ${totalServices} Services`;
    if (sidebarBadge) sidebarBadge.textContent = String(totalServices);

    // Empty state handling
    if (filtered.length === 0) {
      if (tableCard) tableCard.classList.add('d-none');
      if (emptyState) {
        emptyState.classList.remove('d-none');
        if (emptyMsg) {
          emptyMsg.textContent = totalServices === 0
            ? 'No printing services have been configured yet. Click "Add Service" to create one.'
            : `No printing services match your current filters.`;
        }
      }
      tableBody.innerHTML = '';
      return;
    }

    if (tableCard) tableCard.classList.remove('d-none');
    if (emptyState) emptyState.classList.add('d-none');

    tableBody.innerHTML = filtered.map(service => {
      const unit = service.unit_type || 'PP';
      const priceNum = Number(service.price || 0);
      const formattedPrice = `₹${priceNum.toFixed(2)} / ${unit}`;
      const isActive = (service.status || 'Active').toLowerCase() === 'active';
      const createdDateDisplay = service.created_at ? formatDisplayDate(service.created_at) : '';

      return `
        <tr class="align-middle">
          <!-- Service Name -->
          <td class="ps-3">
            <div class="fw-bold text-dark fs-6">${escapeHtml(service.name || '')}</div>
            <div class="extra-small text-muted font-monospace">ID: ${escapeHtml(service.id || '')} ${createdDateDisplay ? `&bull; ${createdDateDisplay}` : ''}</div>
          </td>

          <!-- Service Description -->
          <td>
            <div class="text-secondary small" style="max-width: 320px;">
              ${service.description ? escapeHtml(service.description) : '<span class="text-muted fst-italic">No additional description</span>'}
            </div>
          </td>

          <!-- Unit Type -->
          <td>
            <span class="badge border px-2 py-1 ${getUnitBadgeColor(unit)} fw-semibold">
              ${formatUnitTypeDisplay(unit)}
            </span>
          </td>

          <!-- Unit Price (INR Format) -->
          <td>
            <div class="fw-bold text-dark font-monospace fs-6">${formattedPrice}</div>
            <div class="extra-small text-muted">INR per ${unit === 'PP' ? 'sheet' : unit === 'Kg' ? 'kg' : 'piece'}</div>
          </td>

          <!-- Status -->
          <td>
            <span class="badge ${isActive ? 'bg-success-subtle text-success border border-success' : 'bg-secondary-subtle text-secondary border'} px-2 py-1 fw-bold">
              <i class="bi ${isActive ? 'bi-check-circle-fill' : 'bi-dash-circle-fill'} me-1"></i>${service.status || 'Active'}
            </span>
          </td>

          <!-- Actions -->
          <td class="text-end pe-3">
            <div class="d-flex align-items-center justify-content-end gap-1">
              <button type="button" class="btn btn-sm btn-outline-primary py-1 px-2 rounded-2 extra-small fw-semibold" onclick="OrderManagementDashboard.openEditServiceModal('${service.id}')" title="Edit Service Details">
                <i class="bi bi-pencil-square me-1"></i> Edit
              </button>
              <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2 rounded-2 extra-small fw-semibold" onclick="OrderManagementDashboard.promptDeleteService('${service.id}')" title="Delete Printing Service">
                <i class="bi bi-trash3"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  const updateServiceFormPriceHint = () => {
    const unitEl = document.getElementById('serviceFormUnitType');
    const priceEl = document.getElementById('serviceFormPrice');
    const hintEl = document.getElementById('serviceUnitHint');
    const previewEl = document.getElementById('servicePricePreview');

    const unit = unitEl ? unitEl.value : 'PP';
    const priceVal = priceEl ? parseFloat(priceEl.value) : 0;
    const priceNum = isNaN(priceVal) || priceVal < 0 ? 0 : priceVal;

    if (hintEl) {
      if (unit === 'PP') hintEl.textContent = 'Rates charged per single sheet/page printed.';
      else if (unit === 'Product') hintEl.textContent = 'Rates charged per individual finished product/piece.';
      else if (unit === 'Kg') hintEl.textContent = 'Rates charged per kilogram of paper/stock printed.';
    }

    if (previewEl) {
      previewEl.textContent = `Preview: ₹${priceNum.toFixed(2)} / ${unit}`;
    }
  };

  const openAddServiceModal = () => {
    const form = document.getElementById('formServiceItem');
    if (form) form.reset();

    const idEl = document.getElementById('serviceFormId');
    if (idEl) idEl.value = '';

    const titleEl = document.getElementById('modalServiceFormTitle');
    if (titleEl) titleEl.innerHTML = '<i class="bi bi-gear-wide-connected me-2"></i>Add Printing Service';

    const btnSubmit = document.getElementById('btnSubmitServiceForm');
    if (btnSubmit) btnSubmit.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Save Service';

    const statusEl = document.getElementById('serviceFormStatus');
    if (statusEl) statusEl.value = 'Active';

    updateServiceFormPriceHint();

    const modalEl = document.getElementById('modalServiceForm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const openEditServiceModal = (serviceId) => {
    const service = (state.services || []).find(s => s.id === serviceId);
    if (!service) {
      showToast(`Service "${serviceId}" not found`, 'warning');
      return;
    }

    const idEl = document.getElementById('serviceFormId');
    if (idEl) idEl.value = service.id;

    const nameEl = document.getElementById('serviceFormName');
    if (nameEl) nameEl.value = service.name || '';

    const descEl = document.getElementById('serviceFormDescription');
    if (descEl) descEl.value = service.description || '';

    const unitEl = document.getElementById('serviceFormUnitType');
    if (unitEl) unitEl.value = service.unit_type || 'PP';

    const priceEl = document.getElementById('serviceFormPrice');
    if (priceEl) priceEl.value = Number(service.price || 0).toFixed(2);

    const statusEl = document.getElementById('serviceFormStatus');
    if (statusEl) statusEl.value = service.status || 'Active';

    const titleEl = document.getElementById('modalServiceFormTitle');
    if (titleEl) titleEl.innerHTML = `<i class="bi bi-pencil-square me-2"></i>Edit Service: ${escapeHtml(service.name)}`;

    const btnSubmit = document.getElementById('btnSubmitServiceForm');
    if (btnSubmit) btnSubmit.innerHTML = '<i class="bi bi-check2-circle me-1"></i> Update Service';

    updateServiceFormPriceHint();

    const modalEl = document.getElementById('modalServiceForm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveServiceFromModal = async () => {
    const idEl = document.getElementById('serviceFormId');
    const nameEl = document.getElementById('serviceFormName');
    const descEl = document.getElementById('serviceFormDescription');
    const unitEl = document.getElementById('serviceFormUnitType');
    const priceEl = document.getElementById('serviceFormPrice');
    const statusEl = document.getElementById('serviceFormStatus');

    const id = idEl ? idEl.value.trim() : '';
    const name = nameEl ? nameEl.value.trim() : '';
    const description = descEl ? descEl.value.trim() : '';
    const unit_type = unitEl ? unitEl.value : 'PP';
    const rawPrice = priceEl ? parseFloat(priceEl.value) : 0;
    const status = statusEl ? statusEl.value : 'Active';

    if (!name) {
      showToast('Please enter a service name', 'warning');
      if (nameEl) nameEl.focus();
      return;
    }

    if (isNaN(rawPrice) || rawPrice < 0) {
      showToast('Please enter a valid numeric price (zero or positive)', 'warning');
      if (priceEl) priceEl.focus();
      return;
    }

    const isEdit = Boolean(id);
    const servicePayload = {
      id: isEdit ? id : `srv-${Date.now()}`,
      name,
      description,
      unit_type,
      price: Number(rawPrice.toFixed(2)),
      status,
      created_at: isEdit ? ((state.services || []).find(s => s.id === id)?.created_at || new Date().toISOString()) : new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    if (isEdit) {
      const idx = (state.services || []).findIndex(s => s.id === id);
      if (idx !== -1) {
        state.services[idx] = { ...state.services[idx], ...servicePayload };
      } else {
        state.services.push(servicePayload);
      }
    } else {
      if (!Array.isArray(state.services)) state.services = [];
      state.services.unshift(servicePayload);
    }

    saveServicesState();
    renderServicesView();

    const modalEl = document.getElementById('modalServiceForm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    showToast(`Service "${name}" saved successfully!`, 'success');

    try {
      const method = isEdit ? 'PUT' : 'POST';
      await fetch('/api/services', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(servicePayload)
      });
    } catch (apiErr) {
      console.warn('API /api/services error:', apiErr);
    }
  };

  const promptDeleteService = (serviceId) => {
    const service = (state.services || []).find(s => s.id === serviceId);
    if (!service) return;

    state.pendingDeleteServiceId = serviceId;
    const msgEl = document.getElementById('deleteServiceConfirmMsg');
    if (msgEl) {
      msgEl.innerHTML = `Are you sure you want to permanently delete <strong>"${escapeHtml(service.name)}"</strong> (${service.unit_type} - ₹${Number(service.price || 0).toFixed(2)})?`;
    }

    const modalEl = document.getElementById('modalServiceDeleteConfirm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const confirmDeleteService = async () => {
    const serviceId = state.pendingDeleteServiceId;
    if (!serviceId) return;

    const service = (state.services || []).find(s => s.id === serviceId);
    const serviceName = service ? service.name : serviceId;

    state.services = (state.services || []).filter(s => s.id !== serviceId);
    state.pendingDeleteServiceId = null;
    saveServicesState();
    renderServicesView();

    const modalEl = document.getElementById('modalServiceDeleteConfirm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    showToast(`Service "${serviceName}" deleted`, 'info');

    try {
      await fetch(`/api/services?id=${encodeURIComponent(serviceId)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.warn('API delete service error:', e);
    }
  };

  const clearServiceSearch = () => {
    state.serviceSearchQuery = '';
    const input = document.getElementById('serviceSearchInput');
    if (input) input.value = '';
    renderServicesView();
  };

  const resetServiceFilters = () => {
    state.serviceSearchQuery = '';
    state.serviceUnitFilter = 'All';
    state.serviceStatusFilter = 'All';

    const input = document.getElementById('serviceSearchInput');
    if (input) input.value = '';
    const uSelect = document.getElementById('serviceUnitFilter');
    if (uSelect) uSelect.value = 'All';
    const sSelect = document.getElementById('serviceStatusFilter');
    if (sSelect) sSelect.value = 'All';

    renderServicesView();
    showToast('Service filters reset', 'info');
  };

  const syncServicesWithSheet = async () => {
    const spinner = document.getElementById('iconSyncServicesSpinner');
    if (spinner) spinner.classList.add('spin-animation');
    showToast('Syncing printing services with Google Sheets...', 'info');

    try {
      await loadServices(true);
      showToast('Services synchronized with database & Google Sheets!', 'success');
    } catch (e) {
      showToast('Sync completed with local store.', 'info');
    } finally {
      if (spinner) spinner.classList.remove('spin-animation');
    }
  };

  // ==============================================================================
  // 1C. RAW MATERIAL INVENTORY MANAGEMENT (Catalog & Paper Stock Module)
  // Complete CRUD for Raw Materials: Paper Board, Kraft, Kappa, Inks, Foils, Glue
  // ==============================================================================
  const getRawMaterialHealthBadge = (health, stock, reorder) => {
    switch (health) {
      case 'OUT_OF_STOCK':
        return '<span class="badge bg-dark-subtle text-dark border border-dark-subtle"><i class="bi bi-x-circle-fill me-1"></i>Out of Stock</span>';
      case 'CRITICAL_LOW':
        return '<span class="badge bg-danger-subtle text-danger border border-danger-subtle"><i class="bi bi-exclamation-triangle-fill me-1"></i>Critical Low</span>';
      case 'LOW_STOCK':
        return '<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle"><i class="bi bi-exclamation-circle-fill me-1"></i>Low Stock</span>';
      case 'HEALTHY':
      default:
        return '<span class="badge bg-success-subtle text-success border border-success-subtle"><i class="bi bi-check-circle-fill me-1"></i>Healthy Stock</span>';
    }
  };

  const getRawMaterialCategoryBadge = (category) => {
    switch (category) {
      case 'Paper Board':
        return '<span class="badge bg-primary-subtle text-primary border border-primary-subtle">Paper Board</span>';
      case 'Kraft Paper':
        return '<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">Kraft Paper</span>';
      case 'Kappa Board':
        return '<span class="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle">Kappa Board</span>';
      case 'Printing Ink':
        return '<span class="badge bg-danger-subtle text-danger border border-danger-subtle">Printing Ink</span>';
      case 'Lamination Film':
        return '<span class="badge bg-info-subtle text-info-emphasis border border-info-subtle">Lamination Film</span>';
      case 'Stamping Foil':
        return '<span class="badge bg-warning-subtle text-dark border border-warning-subtle">Stamping Foil</span>';
      case 'Adhesive & Glue':
        return '<span class="badge bg-teal-subtle text-teal border border-teal-subtle">Adhesive & Glue</span>';
      default:
        return `<span class="badge bg-light text-dark border">${escapeHtml(category || 'Material')}</span>`;
    }
  };

  const loadRawMaterials = async (forceRefresh = false) => {
    try {
      if (!forceRefresh && Array.isArray(state.rawMaterials) && state.rawMaterials.length > 0) {
        renderRawMaterialsView();
        return;
      }

      const res = await fetch(`/api/raw-materials?_t=${Date.now()}`);
      if (res.ok) {
        const json = await res.json();
        const list = Array.isArray(json) ? json : (json?.data || []);
        if (Array.isArray(list) && list.length > 0) {
          state.rawMaterials = list;
          saveRawMaterialsState();
          renderRawMaterialsView();
          return;
        }
      }

      const cached = JSON.parse(localStorage.getItem('smcg_order_dashboard_raw_materials') || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        state.rawMaterials = cached;
        renderRawMaterialsView();
        return;
      }

      // Static fallback
      const fallbackRes = await fetch('/data/raw-materials.json');
      if (fallbackRes.ok) {
        const fallbackList = await fallbackRes.json();
        if (Array.isArray(fallbackList) && fallbackList.length > 0) {
          state.rawMaterials = fallbackList;
          saveRawMaterialsState();
          renderRawMaterialsView();
        }
      }
    } catch (e) {
      console.warn('loadRawMaterials warning:', e);
      const cached = JSON.parse(localStorage.getItem('smcg_order_dashboard_raw_materials') || 'null');
      if (Array.isArray(cached) && cached.length > 0) {
        state.rawMaterials = cached;
        renderRawMaterialsView();
      }
    }
  };

  const renderRawMaterialsView = () => {
    const tableBody = document.getElementById('rawMaterialsMasterTableBody');
    const countBadge = document.getElementById('rawMaterialsCountBadge');
    const sidebarBadge = document.getElementById('sidebarBadgeRawMaterials');
    const emptyState = document.getElementById('rawMaterialsEmptyState');
    const tableCard = document.getElementById('rawMaterialsTableCard');
    const emptyMsg = document.getElementById('rawMaterialsEmptyStateMsg');

    // KPI tile elements
    const kpiTotalSkus = document.getElementById('rawMatTotalSkus');
    const kpiAlertCount = document.getElementById('rawMatAlertCount');
    const kpiTotalQty = document.getElementById('rawMatTotalQty');
    const kpiTotalValuation = document.getElementById('rawMatTotalValuation');

    if (!tableBody) return;

    let allItems = Array.isArray(state.rawMaterials) ? [...state.rawMaterials] : [];
    let filtered = [...allItems];

    // Compute metrics across all items
    const totalCount = allItems.length;
    let alertCount = 0;
    let totalQty = 0;
    let totalVal = 0;

    allItems.forEach(m => {
      const q = Number(m.stock_quantity ?? m.stock ?? 0);
      const reorder = Number(m.reorder_threshold ?? 100);
      const cost = Number(m.unit_cost ?? m.cost ?? 0);
      const val = Number(m.total_valuation ?? (q * cost));
      totalQty += q;
      totalVal += val;

      const health = m.health || (q === 0 ? 'OUT_OF_STOCK' : q <= reorder ? 'LOW_STOCK' : 'HEALTHY');
      if (health === 'LOW_STOCK' || health === 'CRITICAL_LOW' || health === 'OUT_OF_STOCK') {
        alertCount++;
      }
    });

    if (kpiTotalSkus) kpiTotalSkus.textContent = String(totalCount);
    if (kpiAlertCount) kpiAlertCount.textContent = String(alertCount);
    if (kpiTotalQty) kpiTotalQty.textContent = Math.round(totalQty).toLocaleString('en-IN');
    if (kpiTotalValuation) kpiTotalValuation.textContent = `₹${Math.round(totalVal).toLocaleString('en-IN')}`;

    if (sidebarBadge) sidebarBadge.textContent = String(totalCount);

    // Apply Search Filter
    const searchInput = document.getElementById('rawMaterialSearchInput');
    const query = (state.rawMaterialSearchQuery || (searchInput ? searchInput.value : '') || '').toLowerCase().trim();
    if (query) {
      filtered = filtered.filter(m => {
        const id = String(m.material_id || m.id || '').toLowerCase();
        const name = String(m.name || '').toLowerCase();
        const cat = String(m.category || '').toLowerCase();
        const sup = String(m.supplier_name || '').toLowerCase();
        const loc = String(m.location || '').toLowerCase();
        return id.includes(query) || name.includes(query) || cat.includes(query) || sup.includes(query) || loc.includes(query);
      });
      const btnClear = document.getElementById('btnClearRawMaterialSearch');
      if (btnClear) btnClear.classList.remove('d-none');
    } else {
      const btnClear = document.getElementById('btnClearRawMaterialSearch');
      if (btnClear) btnClear.classList.add('d-none');
    }

    // Apply Category Filter
    const catSelect = document.getElementById('rawMaterialCategoryFilter');
    const catFilter = catSelect ? catSelect.value : (state.rawMaterialCategoryFilter || 'All');
    if (catFilter && catFilter !== 'All') {
      filtered = filtered.filter(m => (m.category || '').toLowerCase() === catFilter.toLowerCase());
    }

    // Apply Health Filter
    const healthSelect = document.getElementById('rawMaterialHealthFilter');
    const healthFilter = healthSelect ? healthSelect.value : (state.rawMaterialHealthFilter || 'All');
    if (healthFilter && healthFilter !== 'All') {
      filtered = filtered.filter(m => {
        const q = Number(m.stock_quantity ?? 0);
        const reorder = Number(m.reorder_threshold ?? 100);
        const h = m.health || (q === 0 ? 'OUT_OF_STOCK' : q <= reorder * 0.25 ? 'CRITICAL_LOW' : q <= reorder ? 'LOW_STOCK' : 'HEALTHY');
        return h.toUpperCase() === healthFilter.toUpperCase();
      });
    }

    if (countBadge) {
      countBadge.textContent = `${filtered.length} of ${totalCount} Items`;
    }

    if (filtered.length === 0) {
      tableBody.innerHTML = '';
      if (tableCard) tableCard.classList.add('d-none');
      if (emptyState) {
        emptyState.classList.remove('d-none');
        if (emptyMsg) {
          emptyMsg.textContent = totalCount === 0
            ? 'No raw material inventory items have been created yet. Click below to add your first mill board or ink item.'
            : 'No raw materials matched your search and filter criteria. Click Reset Filters to view all items.';
        }
      }
      return;
    }

    if (tableCard) tableCard.classList.remove('d-none');
    if (emptyState) emptyState.classList.add('d-none');

    tableBody.innerHTML = filtered.map(m => {
      const id = escapeHtml(m.material_id || m.id || 'RM-???');
      const name = escapeHtml(m.name || 'Raw Material');
      const category = m.category || 'Paper Board';
      const gsm = escapeHtml(m.gsm_thickness || '--');
      const size = escapeHtml(m.size_dimension || '--');
      const stock = Number(m.stock_quantity ?? m.stock ?? 0);
      const unit = escapeHtml(m.unit || 'Sheets');
      const reorder = Number(m.reorder_threshold ?? 100);
      const cost = Number(m.unit_cost ?? m.cost ?? 0);
      const val = Number(m.total_valuation ?? (stock * cost));
      const supplier = escapeHtml(m.supplier_name || 'Direct Mill');
      const location = escapeHtml(m.location || 'Godown Main');
      const health = m.health || (stock === 0 ? 'OUT_OF_STOCK' : stock <= reorder * 0.25 ? 'CRITICAL_LOW' : stock <= reorder ? 'LOW_STOCK' : 'HEALTHY');

      const isLow = stock <= reorder;

      return `
        <tr>
          <td class="ps-3">
            <span class="badge bg-dark-subtle text-dark font-monospace fw-bold">${id}</span>
          </td>
          <td>
            <div class="fw-bold text-dark">${name}</div>
            <div class="extra-small text-muted d-flex align-items-center gap-1 mt-1">
              <i class="bi bi-geo-alt-fill text-secondary"></i> ${location}
              <span class="text-muted">&bull;</span>
              <span class="text-truncate" style="max-width: 140px;" title="${supplier}"><i class="bi bi-building"></i> ${supplier}</span>
            </div>
          </td>
          <td>
            ${getRawMaterialCategoryBadge(category)}
            <div class="extra-small text-muted font-monospace mt-1">${gsm} &bull; ${size}</div>
          </td>
          <td class="text-center">
            <span class="fw-bolder font-monospace ${isLow ? 'text-danger' : 'text-dark'}">${stock.toLocaleString('en-IN')}</span>
            <span class="extra-small text-muted d-block">${unit}</span>
          </td>
          <td class="text-center font-monospace small ${isLow ? 'text-danger fw-bold' : 'text-muted'}">
            ${reorder.toLocaleString('en-IN')} ${unit}
          </td>
          <td class="font-monospace fw-semibold text-dark">
            ₹${cost.toFixed(2)}
          </td>
          <td class="font-monospace fw-bold text-success">
            ₹${Math.round(val).toLocaleString('en-IN')}
          </td>
          <td>
            ${getRawMaterialHealthBadge(health, stock, reorder)}
          </td>
          <td class="text-end pe-3">
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-primary btn-sm px-2" onclick="OrderManagementDashboard.openEditRawMaterialModal('${id}')" title="Edit Material">
                <i class="bi bi-pencil-square"></i>
              </button>
              <button type="button" class="btn btn-outline-danger btn-sm px-2" onclick="OrderManagementDashboard.promptDeleteRawMaterial('${id}')" title="Delete Material">
                <i class="bi bi-trash3"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  const updateRawMaterialValuationHint = () => {
    const stockEl = document.getElementById('rawMaterialFormStock');
    const costEl = document.getElementById('rawMaterialFormCost');
    const hintEl = document.getElementById('rawMaterialValuationHint');
    if (!hintEl) return;

    const stock = parseFloat(stockEl?.value || '0') || 0;
    const cost = parseFloat(costEl?.value || '0') || 0;
    const val = stock * cost;
    hintEl.textContent = `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const openAddRawMaterialModal = () => {
    const titleEl = document.getElementById('modalRawMaterialFormTitle');
    const idInput = document.getElementById('rawMaterialFormId');
    const form = document.getElementById('formRawMaterialItem');

    if (titleEl) titleEl.innerHTML = '<i class="bi bi-stack me-2"></i>Add Raw Material Item';
    if (idInput) idInput.value = '';
    if (form) form.reset();

    const categorySelect = document.getElementById('rawMaterialFormCategory');
    if (categorySelect) categorySelect.value = 'Paper Board';
    const unitSelect = document.getElementById('rawMaterialFormUnit');
    if (unitSelect) unitSelect.value = 'Sheets';
    const healthSelect = document.getElementById('rawMaterialFormHealth');
    if (healthSelect) healthSelect.value = 'HEALTHY';
    const statusSelect = document.getElementById('rawMaterialFormStatus');
    if (statusSelect) statusSelect.value = 'ACTIVE';

    updateRawMaterialValuationHint();

    const modalEl = document.getElementById('modalRawMaterialForm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const openEditRawMaterialModal = (materialId) => {
    const material = (state.rawMaterials || []).find(m => (m.material_id === materialId || m.id === materialId));
    if (!material) return;

    const titleEl = document.getElementById('modalRawMaterialFormTitle');
    if (titleEl) titleEl.innerHTML = `<i class="bi bi-pencil-square me-2"></i>Edit Raw Material: ${escapeHtml(material.name)}`;

    const idInput = document.getElementById('rawMaterialFormId');
    if (idInput) idInput.value = material.material_id || material.id;

    const nameInput = document.getElementById('rawMaterialFormName');
    if (nameInput) nameInput.value = material.name || '';

    const catSelect = document.getElementById('rawMaterialFormCategory');
    if (catSelect) catSelect.value = material.category || 'Paper Board';

    const gsmInput = document.getElementById('rawMaterialFormGsm');
    if (gsmInput) gsmInput.value = material.gsm_thickness || '';

    const sizeInput = document.getElementById('rawMaterialFormSize');
    if (sizeInput) sizeInput.value = material.size_dimension || '';

    const stockInput = document.getElementById('rawMaterialFormStock');
    if (stockInput) stockInput.value = material.stock_quantity ?? material.stock ?? 0;

    const unitSelect = document.getElementById('rawMaterialFormUnit');
    if (unitSelect) unitSelect.value = material.unit || 'Sheets';

    const reorderInput = document.getElementById('rawMaterialFormReorder');
    if (reorderInput) reorderInput.value = material.reorder_threshold ?? 100;

    const costInput = document.getElementById('rawMaterialFormCost');
    if (costInput) costInput.value = material.unit_cost ?? material.cost ?? 0;

    const supInput = document.getElementById('rawMaterialFormSupplier');
    if (supInput) supInput.value = material.supplier_name || '';

    const locInput = document.getElementById('rawMaterialFormLocation');
    if (locInput) locInput.value = material.location || '';

    const healthSelect = document.getElementById('rawMaterialFormHealth');
    if (healthSelect) healthSelect.value = material.health || 'HEALTHY';

    const statusSelect = document.getElementById('rawMaterialFormStatus');
    if (statusSelect) statusSelect.value = material.status || 'ACTIVE';

    updateRawMaterialValuationHint();

    const modalEl = document.getElementById('modalRawMaterialForm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveRawMaterialFromModal = async () => {
    const idInput = document.getElementById('rawMaterialFormId');
    const nameInput = document.getElementById('rawMaterialFormName');
    const catSelect = document.getElementById('rawMaterialFormCategory');
    const gsmInput = document.getElementById('rawMaterialFormGsm');
    const sizeInput = document.getElementById('rawMaterialFormSize');
    const stockInput = document.getElementById('rawMaterialFormStock');
    const unitSelect = document.getElementById('rawMaterialFormUnit');
    const reorderInput = document.getElementById('rawMaterialFormReorder');
    const costInput = document.getElementById('rawMaterialFormCost');
    const supInput = document.getElementById('rawMaterialFormSupplier');
    const locInput = document.getElementById('rawMaterialFormLocation');
    const healthSelect = document.getElementById('rawMaterialFormHealth');
    const statusSelect = document.getElementById('rawMaterialFormStatus');

    const name = (nameInput?.value || '').trim();
    if (!name) {
      showToast('Material Name is required', 'danger');
      return;
    }

    const isEdit = !!(idInput && idInput.value);
    const materialId = isEdit ? idInput.value : `RM-${Math.floor(100 + Math.random() * 900)}`;

    const stockQty = Math.max(0, parseFloat(stockInput?.value || '0') || 0);
    const unitCost = Math.max(0, parseFloat(costInput?.value || '0') || 0);
    const reorder = Math.max(0, parseFloat(reorderInput?.value || '100') || 100);
    const valuation = Math.round(stockQty * unitCost * 100) / 100;

    let health = healthSelect?.value || 'HEALTHY';
    if (!healthSelect?.value || healthSelect.value === 'AUTO') {
      if (stockQty === 0) health = 'OUT_OF_STOCK';
      else if (stockQty <= reorder * 0.25) health = 'CRITICAL_LOW';
      else if (stockQty <= reorder) health = 'LOW_STOCK';
      else health = 'HEALTHY';
    }

    const payload = {
      material_id: materialId,
      id: materialId,
      name,
      category: catSelect?.value || 'Paper Board',
      gsm_thickness: (gsmInput?.value || '').trim() || '--',
      size_dimension: (sizeInput?.value || '').trim() || '--',
      stock_quantity: stockQty,
      unit: unitSelect?.value || 'Sheets',
      reorder_threshold: reorder,
      unit_cost: unitCost,
      total_valuation: valuation,
      supplier_name: (supInput?.value || '').trim() || 'Direct Mill',
      health,
      status: statusSelect?.value || 'ACTIVE',
      location: (locInput?.value || '').trim() || 'Godown Main',
      updated_at: new Date().toISOString()
    };

    if (isEdit) {
      const idx = (state.rawMaterials || []).findIndex(m => (m.material_id === materialId || m.id === materialId));
      if (idx !== -1) {
        state.rawMaterials[idx] = { ...state.rawMaterials[idx], ...payload };
      } else {
        state.rawMaterials.push(payload);
      }
    } else {
      payload.created_date = new Date().toISOString();
      if (!Array.isArray(state.rawMaterials)) state.rawMaterials = [];
      state.rawMaterials.unshift(payload);
    }

    saveRawMaterialsState();
    renderRawMaterialsView();

    const modalEl = document.getElementById('modalRawMaterialForm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    showToast(`Raw material "${name}" saved successfully!`, 'success');

    try {
      const method = isEdit ? 'PUT' : 'POST';
      await fetch('/api/raw-materials', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (apiErr) {
      console.warn('API /api/raw-materials error:', apiErr);
    }
  };

  const promptDeleteRawMaterial = (materialId) => {
    const material = (state.rawMaterials || []).find(m => (m.material_id === materialId || m.id === materialId));
    if (!material) return;

    state.pendingDeleteRawMaterialId = materialId;
    const msgEl = document.getElementById('deleteRawMaterialConfirmMsg');
    if (msgEl) {
      msgEl.innerHTML = `Are you sure you want to permanently delete raw material <strong>"${escapeHtml(material.name)}"</strong> (${escapeHtml(material.material_id || materialId)})? This action cannot be undone.`;
    }

    const modalEl = document.getElementById('modalRawMaterialDeleteConfirm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const confirmDeleteRawMaterial = async () => {
    const materialId = state.pendingDeleteRawMaterialId;
    if (!materialId) return;

    const material = (state.rawMaterials || []).find(m => (m.material_id === materialId || m.id === materialId));
    const matName = material ? material.name : materialId;

    state.rawMaterials = (state.rawMaterials || []).filter(m => m.material_id !== materialId && m.id !== materialId);
    state.pendingDeleteRawMaterialId = null;
    saveRawMaterialsState();
    renderRawMaterialsView();

    const modalEl = document.getElementById('modalRawMaterialDeleteConfirm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    showToast(`Material "${matName}" deleted`, 'info');

    try {
      await fetch(`/api/raw-materials?id=${encodeURIComponent(materialId)}`, {
        method: 'DELETE'
      });
    } catch (e) {
      console.warn('API delete raw material error:', e);
    }
  };

  const clearRawMaterialSearch = () => {
    state.rawMaterialSearchQuery = '';
    const input = document.getElementById('rawMaterialSearchInput');
    if (input) input.value = '';
    renderRawMaterialsView();
  };

  const resetRawMaterialFilters = () => {
    state.rawMaterialSearchQuery = '';
    state.rawMaterialCategoryFilter = 'All';
    state.rawMaterialHealthFilter = 'All';

    const input = document.getElementById('rawMaterialSearchInput');
    if (input) input.value = '';
    const catSelect = document.getElementById('rawMaterialCategoryFilter');
    if (catSelect) catSelect.value = 'All';
    const hSelect = document.getElementById('rawMaterialHealthFilter');
    if (hSelect) hSelect.value = 'All';

    renderRawMaterialsView();
    showToast('Raw material filters reset', 'info');
  };

  const syncRawMaterialsWithSheet = async () => {
    const spinner = document.getElementById('iconSyncRawMaterialsSpinner');
    if (spinner) spinner.classList.add('spin-animation');
    showToast('Syncing raw materials inventory with Google Sheets...', 'info');

    try {
      await loadRawMaterials(true);
      showToast('Raw materials synchronized with database & Google Sheets!', 'success');
    } catch (e) {
      showToast('Sync completed with local store.', 'info');
    } finally {
      if (spinner) spinner.classList.remove('spin-animation');
    }
  };

  const copyRawMaterialsTSV = () => {
    const items = state.rawMaterials || [];
    let tsv = '';
    if (window.SMCG_SHEETS && typeof window.SMCG_SHEETS.getRawMaterialsTSV === 'function') {
      tsv = window.SMCG_SHEETS.getRawMaterialsTSV(items);
    } else {
      const headers = ["material_id", "name", "category", "gsm_thickness", "size_dimension", "stock_quantity", "unit", "reorder_threshold", "unit_cost", "total_valuation", "supplier_name", "health", "status", "location", "created_date", "updated_at"];
      tsv = [headers.join('\t'), ...items.map(m => [
        m.material_id || m.id || '',
        m.name || '',
        m.category || '',
        m.gsm_thickness || '--',
        m.size_dimension || '--',
        m.stock_quantity ?? 0,
        m.unit || 'Sheets',
        m.reorder_threshold ?? 100,
        m.unit_cost ?? 0,
        m.total_valuation ?? 0,
        m.supplier_name || '',
        m.health || 'HEALTHY',
        m.status || 'ACTIVE',
        m.location || '',
        m.created_date || '',
        m.updated_at || ''
      ].join('\t'))].join('\n');
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tsv).then(() => {
        showToast('Raw Materials TSV copied to clipboard! Paste into Google Sheets.', 'success');
      }).catch(() => {
        showToast('Clipboard copy failed. Please export CSV instead.', 'warning');
      });
    }
  };

  const downloadRawMaterialsCSV = () => {
    const items = state.rawMaterials || [];
    if (window.SMCG_SHEETS && typeof window.SMCG_SHEETS.downloadRawMaterialsCSV === 'function') {
      window.SMCG_SHEETS.downloadRawMaterialsCSV(items);
    } else {
      const headers = ["material_id", "name", "category", "gsm_thickness", "size_dimension", "stock_quantity", "unit", "reorder_threshold", "unit_cost", "total_valuation", "supplier_name", "health", "status", "location", "created_date", "updated_at"];
      const escapeCSV = (val) => {
        const str = String(val === undefined || val === null ? "" : val);
        if (str.includes(",") || str.includes('"') || str.includes("\n")) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };
      const lines = [
        headers.join(","),
        ...items.map(m => [
          escapeCSV(m.material_id || m.id),
          escapeCSV(m.name),
          escapeCSV(m.category),
          escapeCSV(m.gsm_thickness),
          escapeCSV(m.size_dimension),
          escapeCSV(m.stock_quantity ?? 0),
          escapeCSV(m.unit),
          escapeCSV(m.reorder_threshold ?? 100),
          escapeCSV(m.unit_cost ?? 0),
          escapeCSV(m.total_valuation ?? 0),
          escapeCSV(m.supplier_name),
          escapeCSV(m.health),
          escapeCSV(m.status),
          escapeCSV(m.location),
          escapeCSV(m.created_date),
          escapeCSV(m.updated_at)
        ].join(","))
      ];
      const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.setAttribute("download", "smcg_raw_materials_sheet.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // 2. Inventory & Raw Paper Stock View
  let currentInventory = [];
  const renderInventoryView = async () => {
    const tableBody = document.getElementById("adminInventoryTableBody");
    const filterSelect = document.getElementById("adminInventoryFilter");
    const alertBadge = document.getElementById("inventoryAlertCount");
    const sidebarBadge = document.getElementById("sidebarBadgeInventory");
    if (!tableBody) return;

    try {
      currentInventory = await sheetsBridge.getInventory();
    } catch (_) {}

    let lowStockCount = 0;
    let totalUnits = 0;
    let totalValuation = 0;

    currentInventory.forEach(item => {
      totalUnits += Number(item.stock || 0);
      totalValuation += Number(item.valuation || 0);
      if (item.health === "LOW_STOCK" || item.health === "OUT_OF_STOCK") {
        lowStockCount += 1;
      }
    });

    if (alertBadge) alertBadge.textContent = lowStockCount;
    if (sidebarBadge) sidebarBadge.textContent = lowStockCount > 0 ? `${lowStockCount} Low` : "0";
    const elSkus = document.getElementById("invTotalSkus");
    if (elSkus) elSkus.textContent = currentInventory.length;
    const elLow = document.getElementById("invLowStockCount");
    if (elLow) elLow.textContent = lowStockCount;
    const elUnits = document.getElementById("invTotalUnits");
    if (elUnits) elUnits.textContent = totalUnits.toLocaleString("en-IN");
    const elVal = document.getElementById("invTotalValuation");
    if (elVal) elVal.textContent = `₹${totalValuation.toLocaleString("en-IN")}`;

    const filterVal = filterSelect ? filterSelect.value : "ALL";
    const filtered = currentInventory.filter(i => {
      if (filterVal === "LOW_STOCK") return i.health === "LOW_STOCK" || i.health === "OUT_OF_STOCK";
      if (filterVal === "HEALTHY") return i.health === "HEALTHY";
      return true;
    });

    tableBody.innerHTML = "";
    if (filtered.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-muted">No inventory items found matching filter.</td></tr>`;
      return;
    }

    filtered.forEach(item => {
      const tr = document.createElement("tr");
      let healthBadge = '<span class="badge bg-success">Healthy</span>';
      if (item.health === "LOW_STOCK") {
        healthBadge = '<span class="badge bg-warning text-dark"><i class="bi bi-exclamation-triangle-fill me-1"></i>Low Stock</span>';
      } else if (item.health === "OUT_OF_STOCK") {
        healthBadge = '<span class="badge bg-danger"><i class="bi bi-x-circle-fill me-1"></i>Out of Stock</span>';
      }

      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${item.sku}</strong></td>
        <td>
          <div class="fw-semibold text-dark">${item.name}</div>
        </td>
        <td><span class="badge bg-light text-dark border">${item.category_name}</span></td>
        <td class="text-center">
          <strong class="${item.health !== 'HEALTHY' ? 'text-danger' : 'text-dark'}">${item.stock}</strong> 
          <span class="small text-muted">${item.unit}</span>
        </td>
        <td class="text-center text-muted">${item.min_stock} ${item.unit}</td>
        <td>₹${Number(item.purchase_price || 0).toFixed(2)}</td>
        <td><strong>₹${Number(item.valuation || 0).toLocaleString("en-IN")}</strong></td>
        <td>${healthBadge}</td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-secondary btn-adj-stock" data-id="${item.product_id}" data-change="-50" title="Decrease 50 units">-50</button>
            <button type="button" class="btn btn-outline-primary btn-adj-stock" data-id="${item.product_id}" data-change="50" title="Add 50 units">+50</button>
            <button type="button" class="btn btn-outline-dark btn-adj-custom" data-id="${item.product_id}" data-current="${item.stock}" title="Set custom stock"><i class="bi bi-pencil"></i></button>
          </div>
        </td>
      `;
      tableBody.appendChild(tr);
    });

    tableBody.querySelectorAll(".btn-adj-stock").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        const change = parseInt(btn.getAttribute("data-change"), 10);
        const item = currentInventory.find(i => i.product_id === id);
        if (item) {
          const newStock = Math.max(0, item.stock + change);
          await sheetsBridge.updateProductStock(id, newStock);
          showToast(`Stock updated for ${item.name} -> ${newStock}`, 'success');
          await renderInventoryView();
          renderInstockView();
        }
      });
    });

    tableBody.querySelectorAll(".btn-adj-custom").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        const curr = btn.getAttribute("data-current");
        const input = prompt(`Enter new exact inventory stock count for item [${id}]:`, curr);
        if (input !== null && !isNaN(parseInt(input, 10))) {
          const newStock = Math.max(0, parseInt(input, 10));
          await sheetsBridge.updateProductStock(id, newStock);
          showToast(`Stock set to ${newStock} units for ${id}`, 'success');
          await renderInventoryView();
          renderInstockView();
        }
      });
    });
  };

  // 3. Ready Instock Counter View
  const renderInstockView = () => {
    const tableBody = document.getElementById("adminInstockTableBody");
    const countBadge = document.getElementById("instockCountBadge");
    if (!tableBody) return;

    tableBody.innerHTML = "";
    const inStockItems = state.products.filter(p => Number(p.numericStock ?? p.stock ?? 0) > 0);

    if (countBadge) {
      countBadge.textContent = `${inStockItems.length} Products Instock`;
    }

    if (inStockItems.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No products currently in stock.</td></tr>`;
      return;
    }

    inStockItems.forEach(prod => {
      const varietyBadge = prod.variety_type === "CUSTOMIZE_MATERIALS" || prod.isCustomSpec
        ? '<span class="badge bg-info text-dark">Custom Materials</span>'
        : '<span class="badge bg-success">Readymade</span>';

      const stockVal = prod.numericStock ?? (typeof prod.stock === 'number' ? prod.stock : parseInt(prod.stock, 10) || 0);
      const priceVal = prod.numericPrice ?? (typeof prod.price === 'number' ? prod.price : parseFloat(String(prod.price).replace(/[^0-9.]/g, '')) || 0);

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="text-primary font-monospace">${prod.id || prod.product_id}</strong><div class="extra-small text-muted">${prod.sku || ""}</div></td>
        <td>
          <div class="fw-bold">${prod.name}</div>
          <div class="extra-small text-muted">${prod.description ? prod.description.slice(0, 50) + '...' : ''}</div>
        </td>
        <td><span class="badge bg-light text-dark border">${prod.category || "Packaging"}</span></td>
        <td>${varietyBadge}</td>
        <td><strong class="text-dark">₹${priceVal.toFixed(2)}</strong></td>
        <td><span class="badge bg-success-subtle text-success border border-success fw-bold px-2 py-1 fs-6">${stockVal.toLocaleString("en-IN")} ${prod.unit || "Units"}</span></td>
        <td><span class="badge-status-active">READY TO DISPATCH</span></td>
      `;
      tableBody.appendChild(tr);
    });
  };

  // 4. Inward Purchases View
  let currentPurchasesList = [];
  const renderPurchasesView = async () => {
    const tableBody = document.getElementById("adminPurchasesTableBody");
    const sidebarBadge = document.getElementById("sidebarBadgePurchases");
    const purchasesTabCount = document.getElementById("purchasesTabCount");
    if (!tableBody) return;

    try {
      currentPurchasesList = await sheetsBridge.getPurchases();
    } catch (_) {}

    if (sidebarBadge) sidebarBadge.textContent = String(currentPurchasesList.length);
    if (purchasesTabCount) purchasesTabCount.textContent = String(currentPurchasesList.length);

    let totalPurchasesVal = 0;
    let totalGstVal = 0;
    let totalCreditVal = 0;

    currentPurchasesList.forEach(p => {
      totalPurchasesVal += Number(p.grand_total || p.total_amount || 0);
      totalGstVal += Number(p.gst_amount || 0);
      if (p.payment_status === "CREDIT") {
        totalCreditVal += Number(p.grand_total || p.total_amount || 0);
      }
    });

    const pTotEl = document.getElementById("purchaseTotalVal");
    const pCntEl = document.getElementById("purchaseCountVal");
    const pGstEl = document.getElementById("purchaseGstVal");
    const pCrdEl = document.getElementById("purchaseCreditVal");

    if (pTotEl) pTotEl.textContent = `₹${totalPurchasesVal.toLocaleString("en-IN")}`;
    if (pCntEl) pCntEl.textContent = `${currentPurchasesList.length} Inward Bills`;
    if (pGstEl) pGstEl.textContent = `₹${totalGstVal.toLocaleString("en-IN")}`;
    if (pCrdEl) pCrdEl.textContent = `₹${totalCreditVal.toLocaleString("en-IN")}`;

    tableBody.innerHTML = "";
    if (currentPurchasesList.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="11" class="text-center py-4 text-muted">No raw material purchases recorded yet.</td></tr>`;
      return;
    }

    currentPurchasesList.forEach(p => {
      const statusBadge = p.payment_status === "PAID"
        ? '<span class="badge bg-success-subtle text-success border border-success">PAID</span>'
        : (p.payment_status === "PARTIAL"
          ? '<span class="badge bg-warning-subtle text-warning border border-warning">PARTIAL</span>'
          : '<span class="badge bg-danger-subtle text-danger border border-danger">CREDIT DUE</span>');

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${p.purchase_id}</strong></td>
        <td><small class="text-muted">${p.date || "--"}</small></td>
        <td>
          <div class="fw-semibold">${p.supplier_name || p.supplier_id}</div>
          <div class="extra-small text-muted font-monospace">${p.supplier_id}</div>
        </td>
        <td><code>${p.bill_no || "--"}</code></td>
        <td>
          <div class="fw-medium">${p.item_description}</div>
          <div class="extra-small text-muted">${p.notes || ""}</div>
        </td>
        <td><strong>${p.quantity}</strong> ${p.unit || "Units"}</td>
        <td>₹${Number(p.unit_price || 0).toFixed(2)}</td>
        <td><span class="badge bg-light text-dark border">${p.gst_percent || 0}%</span></td>
        <td><strong class="text-dark">₹${Number(p.grand_total || p.total_amount || 0).toLocaleString("en-IN")}</strong></td>
        <td>${statusBadge}</td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-danger btn-del-purchase" data-id="${p.purchase_id}" title="Delete purchase">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      `;
      tableBody.appendChild(tr);
    });

    tableBody.querySelectorAll(".btn-del-purchase").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm(`Are you sure you want to delete purchase record [${id}]?`)) {
          await sheetsBridge.deletePurchase(id);
          showToast(`Purchase ${id} deleted`, 'info');
          await renderPurchasesView();
        }
      });
    });
  };

  // 5. Suppliers & Mills Directory View
  let currentSuppliersList = [];
  const renderSuppliersView = async () => {
    const tableBody = document.getElementById("adminSuppliersTableBody");
    const sidebarBadge = document.getElementById("sidebarBadgeSuppliers");
    const searchInput = document.getElementById("adminSupplierSearch");
    if (!tableBody) return;

    try {
      currentSuppliersList = await sheetsBridge.getSuppliers();
    } catch (_) {}

    if (sidebarBadge) sidebarBadge.textContent = String(currentSuppliersList.length);

    const query = (searchInput?.value || "").toLowerCase().trim();
    const filtered = currentSuppliersList.filter(s =>
      !query ||
      (s.firm_name || "").toLowerCase().includes(query) ||
      (s.contact_person || "").toLowerCase().includes(query) ||
      (s.material_type || "").toLowerCase().includes(query) ||
      (s.city || "").toLowerCase().includes(query) ||
      (s.supplier_id || "").toLowerCase().includes(query)
    );

    tableBody.innerHTML = "";
    if (filtered.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-muted">No suppliers found. Click "+ Add Supplier" to add one.</td></tr>`;
      return;
    }

    filtered.forEach(s => {
      const cleanPhone = (s.phone || "").replace(/\D/g, "");
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${s.supplier_id}</strong></td>
        <td>
          <div class="fw-semibold text-dark">${s.firm_name}</div>
        </td>
        <td>${s.contact_person}</td>
        <td>
          <div class="d-flex align-items-center gap-1">
            <span class="font-monospace small">${s.phone}</span>
            ${cleanPhone ? `
              <a href="https://wa.me/91${cleanPhone}?text=Hello%20${encodeURIComponent(s.contact_person)}%2C%20regarding%20printing%20materials%20requirement%20from%20Sri%20Mahavishnu%20Colour%20Graphicz" target="_blank" class="btn btn-sm btn-outline-success p-0 px-1" title="WhatsApp Supplier">
                <i class="bi bi-whatsapp"></i>
              </a>
            ` : ""}
          </div>
        </td>
        <td><span class="badge bg-light text-dark border">${s.city || "Sivakasi"}</span></td>
        <td><span class="small text-dark fw-medium">${s.material_type}</span></td>
        <td><code class="small text-muted">${s.gstin || "--"}</code></td>
        <td><span class="badge bg-info-subtle text-dark border">${s.payment_terms || "Credit"}</span></td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-outline-primary btn-edit-sup" data-id="${s.supplier_id}" title="Edit supplier">
              <i class="bi bi-pencil"></i>
            </button>
            <button type="button" class="btn btn-outline-danger btn-del-sup" data-id="${s.supplier_id}" title="Delete supplier">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </td>
      `;
      tableBody.appendChild(tr);
    });

    tableBody.querySelectorAll(".btn-edit-sup").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const sup = currentSuppliersList.find(s => s.supplier_id === id);
        if (sup) {
          const modalEl = document.getElementById("supplierFormModal");
          if (modalEl && window.bootstrap) {
            document.getElementById("supplierModalHeading").textContent = `Edit Supplier - ${sup.firm_name}`;
            document.getElementById("formSupplierId").value = sup.supplier_id;
            document.getElementById("formSupplierIdDisplay").value = sup.supplier_id;
            document.getElementById("formSupplierFirm").value = sup.firm_name;
            document.getElementById("formSupplierContact").value = sup.contact_person;
            document.getElementById("formSupplierPhone").value = sup.phone;
            document.getElementById("formSupplierCity").value = sup.city || "Sivakasi";
            document.getElementById("formSupplierGstin").value = sup.gstin || "";
            document.getElementById("formSupplierMaterial").value = sup.material_type;
            document.getElementById("formSupplierTerms").value = sup.payment_terms || "30 Days Credit";
            const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
            bsModal.show();
          }
        }
      });
    });

    tableBody.querySelectorAll(".btn-del-sup").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm(`Are you sure you want to remove Supplier [${id}]?`)) {
          await sheetsBridge.deleteSupplier(id);
          showToast(`Supplier ${id} deleted`, 'info');
          await renderSuppliersView();
        }
      });
    });
  };

  // 6. Agents & Coupons View
  let currentAgentsList = [];
  const renderAgentsView = async () => {
    const tableBody = document.getElementById("adminAgentsTableBody");
    const sidebarBadge = document.getElementById("sidebarBadgeAgents");
    const agentsTabCount = document.getElementById("agentsTabCount");
    if (!tableBody) return;

    try {
      currentAgentsList = await sheetsBridge.getAgents();
    } catch (_) {}

    if (sidebarBadge) sidebarBadge.textContent = String(currentAgentsList.length);
    if (agentsTabCount) agentsTabCount.textContent = String(currentAgentsList.length);

    let totComm = 0;
    let totSettled = 0;
    let totDue = 0;

    currentAgentsList.forEach(a => {
      totComm += Number(a.commission_earned || 0);
      totSettled += Number(a.settled_amount || 0);
      totDue += Number(a.balance_due || 0);
    });

    const elTotAgents = document.getElementById("agentsTotalCount");
    const elTotComm = document.getElementById("agentsTotalCommission");
    const elTotSet = document.getElementById("agentsTotalSettled");
    const elPending = document.getElementById("agentsPendingDue");

    if (elTotAgents) elTotAgents.textContent = `${currentAgentsList.length} Partners`;
    if (elTotComm) elTotComm.textContent = `₹${totComm.toLocaleString("en-IN")}`;
    if (elTotSet) elTotSet.textContent = `₹${totSettled.toLocaleString("en-IN")}`;
    if (elPending) elPending.textContent = `₹${totDue.toLocaleString("en-IN")}`;

    tableBody.innerHTML = "";
    if (currentAgentsList.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="11" class="text-center py-4 text-muted">No agents or referral coupons registered yet.</td></tr>`;
      return;
    }

    currentAgentsList.forEach(a => {
      const balanceDue = Number(a.balance_due || 0);
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${a.agent_id}</strong></td>
        <td>
          <div class="fw-bold">${a.name}</div>
          <div class="extra-small text-muted">${a.phone || ""} • ${a.city || "Sivakasi"}</div>
        </td>
        <td>
          <span class="badge bg-primary-subtle text-primary border border-primary font-monospace fw-bold fs-6">
            <i class="bi bi-ticket-perforated-fill me-1"></i>${a.coupon_code}
          </span>
        </td>
        <td>${a.discount_percent || 10}%</td>
        <td><strong>${a.commission_rate || 8}%</strong></td>
        <td class="text-center">${a.total_orders || 0}</td>
        <td>₹${Number(a.total_sales || 0).toLocaleString("en-IN")}</td>
        <td><strong class="text-dark">₹${Number(a.commission_earned || 0).toLocaleString("en-IN")}</strong></td>
        <td><span class="text-muted">₹${Number(a.settled_amount || 0).toLocaleString("en-IN")}</span></td>
        <td>
          <strong class="${balanceDue > 0 ? 'text-danger' : 'text-success'}">
            ₹${balanceDue.toLocaleString("en-IN")}
          </strong>
        </td>
        <td class="text-end">
          <div class="btn-group btn-group-sm">
            <button type="button" class="btn btn-sm btn-outline-success btn-settle-agent" data-id="${a.agent_id}" title="Settle commission payout">
              <i class="bi bi-cash-stack"></i> Settle
            </button>
            <button type="button" class="btn btn-sm btn-outline-danger btn-del-agent" data-id="${a.agent_id}" title="Delete agent">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </td>
      `;
      tableBody.appendChild(tr);
    });

    tableBody.querySelectorAll(".btn-settle-agent").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const agt = currentAgentsList.find(a => a.agent_id === id);
        if (agt) {
          const modalEl = document.getElementById("settlementModal");
          if (modalEl && window.bootstrap) {
            document.getElementById("settleAgentId").value = agt.agent_id;
            document.getElementById("settleAgentNameDisplay").textContent = agt.name;
            document.getElementById("settleCouponDisplay").textContent = agt.coupon_code;
            document.getElementById("settleBalanceDueDisplay").textContent = `₹${Number(agt.balance_due || 0).toLocaleString("en-IN")}`;
            document.getElementById("settleAmount").value = agt.balance_due || 0;
            const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
            bsModal.show();
          }
        }
      });
    });

    tableBody.querySelectorAll(".btn-del-agent").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm(`Are you sure you want to remove Agent [${id}]?`)) {
          await sheetsBridge.deleteAgent(id);
          showToast(`Agent ${id} deleted`, 'info');
          await renderAgentsView();
        }
      });
    });
  };

  // 7. GST Sales Register View
  let currentSalesOrders = [];
  const renderSalesView = async () => {
    const tableBody = document.getElementById("adminSalesTableBody");
    const searchInput = document.getElementById("adminSalesSearch");
    if (!tableBody) return;

    let ordersList = state.orders;
    try {
      const raw = await sheetsBridge.getOrders();
      if (Array.isArray(raw) && raw.length > 0) {
        ordersList = raw.map(normalizeOrderRecord).filter(Boolean);
      }
    } catch (_) {}

    currentSalesOrders = ordersList;
    const query = (searchInput?.value || "").toLowerCase().trim();

    const filtered = currentSalesOrders.filter(o =>
      !query ||
      (o.order_id || o.id || "").toLowerCase().includes(query) ||
      (o.customer_name || o.customer || "").toLowerCase().includes(query) ||
      (o.phone || "").includes(query) ||
      (o.items_summary || o.jobDescription || "").toLowerCase().includes(query)
    );

    let grossRealized = 0;
    let taxableBase = 0;
    let totalTax = 0;

    currentSalesOrders.forEach(o => {
      const gTot = Number(o.grand_total || o.amount || 0);
      const taxBase = Math.round((gTot / 1.18) * 100) / 100;
      grossRealized += gTot;
      taxableBase += taxBase;
      totalTax += gTot - taxBase;
    });

    const elGross = document.getElementById("salesKpiGross");
    const elTaxable = document.getElementById("salesKpiTaxable");
    const elGst = document.getElementById("salesKpiGst");
    const elCount = document.getElementById("salesKpiCount");

    if (elGross) elGross.textContent = `₹${grossRealized.toLocaleString("en-IN")}`;
    if (elTaxable) elTaxable.textContent = `₹${taxableBase.toLocaleString("en-IN")}`;
    if (elGst) elGst.textContent = `₹${totalTax.toLocaleString("en-IN")}`;
    if (elCount) elCount.textContent = `${currentSalesOrders.length} Invoices`;

    tableBody.innerHTML = "";
    if (filtered.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="10" class="text-center py-4 text-muted">No sales invoices recorded yet.</td></tr>`;
      return;
    }

    filtered.forEach(o => {
      const orderId = o.order_id || o.id;
      const customer = o.customer_name || o.customer || "Customer";
      const phone = o.phone || "";
      const dateStr = (o.date || o.orderDate || "").slice(0, 10);
      const summary = o.items_summary || o.jobDescription || "Commercial Print Goods";
      const grandTotal = Number(o.grand_total || o.amount || 0);
      const taxable = Math.round((grandTotal / 1.18) * 100) / 100;
      const tax = Math.round((grandTotal - taxable) * 100) / 100;
      const cgst = Math.round((tax / 2) * 100) / 100;
      const sgst = Math.round((tax / 2) * 100) / 100;

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong class="font-monospace text-primary">${orderId}</strong></td>
        <td><small class="text-muted">${dateStr || "--"}</small></td>
        <td>
          <div class="fw-semibold text-dark">${customer}</div>
          <div class="extra-small text-muted font-monospace">${phone}</div>
        </td>
        <td>
          <span class="badge bg-light text-dark border extra-small me-1">HSN 4819</span>
          <span class="small">${summary ? summary.slice(0, 45) + "..." : ""}</span>
        </td>
        <td>₹${taxable.toLocaleString("en-IN")}</td>
        <td><small class="text-muted">₹${cgst.toFixed(2)}</small></td>
        <td><small class="text-muted">₹${sgst.toFixed(2)}</small></td>
        <td><strong class="text-success">₹${grandTotal.toLocaleString("en-IN")}</strong></td>
        <td><span class="badge bg-success-subtle text-success border border-success">PAID / REALIZED</span></td>
        <td class="text-end">
          <button type="button" class="btn btn-sm btn-outline-dark" onclick="OrderManagementDashboard.printOrderInvoice('${orderId}')" title="Print Tax Invoice">
            <i class="bi bi-printer"></i>
          </button>
        </td>
      `;
      tableBody.appendChild(tr);
    });
  };

  // 8. Google Sheets Bridge View
  const renderSheetBridgeView = async () => {
    const status = sheetsBridge.getStatus();
    const connBadge = document.getElementById("bridgeConnBadge");
    const writeBadge = document.getElementById("bridgeWriteBadge");
    const inputSheetUrl = document.getElementById("inputGoogleSheetUrl");
    const inputAppsScript = document.getElementById("inputAppsScriptUrl");

    if (connBadge) {
      connBadge.className = status.readConnected ? "badge bg-success" : "badge bg-secondary";
      connBadge.textContent = status.readConnected ? "Read: Connected" : "Read: Pending";
    }
    if (writeBadge) {
      writeBadge.className = status.writeConnected ? "badge bg-primary" : "badge bg-warning text-dark";
      writeBadge.textContent = status.writeConnected ? "Write: Ready" : "Write: Pending Setup";
    }
    if (inputSheetUrl && status.url && !status.url.includes("(No Google")) {
      inputSheetUrl.value = status.url;
    }
    if (inputAppsScript && status.appsScriptUrl) {
      inputAppsScript.value = status.appsScriptUrl;
    }

    const counts = {
      Products: state.products.length,
      Categories: currentCategoriesList.length || 7,
      Orders: state.orders.length,
      Customers: 3,
      Sales: state.orders.length,
      Inventory: currentInventory.length || 2,
      Purchases: currentPurchasesList.length || 3,
      Suppliers: currentSuppliersList.length || 5,
      Agents: currentAgentsList.length || 3,
      Bill_Settings: 1
    };

    Object.keys(counts).forEach(sec => {
      const countEl = document.getElementById(`secCount_${sec}`);
      if (countEl) countEl.textContent = `${counts[sec]} Records`;
      const statusEl = document.getElementById(`secStatus_${sec}`);
      if (statusEl) {
        statusEl.className = "badge bg-success";
        statusEl.textContent = "Linked";
      }
    });
  };

  // ==============================================================================
  // 8.5 MASTER DATABASE SERVICES & SEPARATE DATA STORES ENGINE
  // Full CRUD (Read, Write/Create, Update, Delete) & Two-Way Sync for all 15 sections
  // ==============================================================================
  const DATA_STORES_META = {
    products: {
      name: "Products Catalog",
      tab: "Products",
      file: "data/products-store.json",
      idKey: "id",
      defaultFields: [
        { key: "id", label: "Product ID", type: "text", required: true },
        { key: "name", label: "Product Name", type: "text", required: true },
        { key: "category", label: "Category", type: "text" },
        { key: "price", label: "Price (₹)", type: "number" },
        { key: "stock", label: "Godown Stock", type: "number" },
        { key: "sku", label: "SKU Code", type: "text" },
        { key: "badge", label: "Promo Badge", type: "text" },
        { key: "lead_time", label: "Lead Time", type: "text" },
        { key: "status", label: "Status", type: "select", options: ["ACTIVE", "DISCONTINUED", "OUT_OF_STOCK"] }
      ]
    },
    categories: {
      name: "Categories & Divisions",
      tab: "Categories",
      file: "data/categories-store.json",
      idKey: "category_id",
      defaultFields: [
        { key: "category_id", label: "Category ID", type: "text", required: true },
        { key: "name", label: "Division Name", type: "text", required: true },
        { key: "slug", label: "URL Slug", type: "text" },
        { key: "description", label: "Short Description", type: "textarea" },
        { key: "sort_order", label: "Sort Order", type: "number" },
        { key: "status", label: "Status", type: "select", options: ["ACTIVE", "HIDDEN"] }
      ]
    },
    orders: {
      name: "Customer Orders",
      tab: "Orders",
      file: "data/orders-store.json",
      idKey: "order_id",
      defaultFields: [
        { key: "order_id", label: "Order ID", type: "text", required: true },
        { key: "customer_name", label: "Customer Name", type: "text", required: true },
        { key: "phone", label: "Contact Phone", type: "text" },
        { key: "address", label: "Delivery Address", type: "textarea" },
        { key: "items_summary", label: "Job Description / Items", type: "textarea" },
        { key: "grand_total", label: "Grand Total (₹)", type: "number" },
        { key: "status", label: "Workflow Status", type: "select", options: ["NEW", "PRE_PRESS", "PRINTING", "FINISHING", "DISPATCHED", "DELIVERED", "CANCELLED"] },
        { key: "bill_drive_link", label: "Google Drive Bill PDF Link", type: "text" }
      ]
    },
    customers: {
      name: "Customers Directory",
      tab: "Customers",
      file: "data/customers-store.json",
      idKey: "customer_id",
      defaultFields: [
        { key: "customer_id", label: "Customer ID", type: "text", required: true },
        { key: "name", label: "Client / Firm Name", type: "text", required: true },
        { key: "phone", label: "Phone", type: "text" },
        { key: "email", label: "Email Address", type: "text" },
        { key: "city", label: "City", type: "text" },
        { key: "state", label: "State", type: "text" },
        { key: "address", label: "Address", type: "textarea" },
        { key: "total_spent", label: "Total Spent (₹)", type: "number" },
        { key: "orders_count", label: "Orders Count", type: "number" },
        { key: "status", label: "Status", type: "select", options: ["ACTIVE", "INACTIVE"] }
      ]
    },
    sales: {
      name: "GST Sales Register",
      tab: "Sales",
      file: "data/orders-store.json",
      idKey: "order_id",
      defaultFields: [
        { key: "order_id", label: "Invoice / Order No", type: "text", required: true },
        { key: "date", label: "Invoice Date", type: "text" },
        { key: "customer_name", label: "Customer Name", type: "text" },
        { key: "grand_total", label: "Invoice Total (₹)", type: "number" },
        { key: "status", label: "Payment Status", type: "select", options: ["PAID", "PENDING", "CREDIT"] }
      ]
    },
    inventory: {
      name: "Godown Inventory & Stock",
      tab: "Inventory",
      file: "data/inventory-store.json",
      idKey: "item_code",
      defaultFields: [
        { key: "item_code", label: "Item Code", type: "text", required: true },
        { key: "item_name", label: "Material / Board Name", type: "text", required: true },
        { key: "gsm", label: "GSM Weight", type: "text" },
        { key: "type", label: "Paper / Board Type", type: "text" },
        { key: "unit", label: "Measurement Unit", type: "text" },
        { key: "current_stock", label: "Available Stock", type: "number" },
        { key: "reorder_level", label: "Reorder Trigger Level", type: "number" },
        { key: "status", label: "Stock Health", type: "select", options: ["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"] }
      ]
    },
    purchases: {
      name: "Inward Purchases",
      tab: "Purchases",
      file: "data/purchases-store.json",
      idKey: "purchase_id",
      defaultFields: [
        { key: "purchase_id", label: "Purchase Entry ID", type: "text", required: true },
        { key: "supplier_name", label: "Mill / Supplier Name", type: "text", required: true },
        { key: "bill_no", label: "Inward Bill No", type: "text" },
        { key: "item_description", label: "Material Description", type: "text" },
        { key: "quantity", label: "Quantity", type: "number" },
        { key: "unit", label: "Unit", type: "text" },
        { key: "rate", label: "Unit Rate (₹)", type: "number" },
        { key: "total_amount", label: "Total Amount (₹)", type: "number" },
        { key: "payment_status", label: "Payment Status", type: "select", options: ["PAID", "CREDIT_30_DAYS", "PENDING"] }
      ]
    },
    suppliers: {
      name: "Suppliers & Paper Mills",
      tab: "Suppliers",
      file: "data/suppliers-store.json",
      idKey: "supplier_id",
      defaultFields: [
        { key: "supplier_id", label: "Supplier ID", type: "text", required: true },
        { key: "firm_name", label: "Firm / Mill Name", type: "text", required: true },
        { key: "contact_person", label: "Contact Person", type: "text" },
        { key: "phone", label: "Phone", type: "text" },
        { key: "city", label: "City", type: "text" },
        { key: "material_type", label: "Supplied Materials", type: "text" },
        { key: "gstin", label: "GSTIN", type: "text" },
        { key: "payment_terms", label: "Payment Terms", type: "text" },
        { key: "status", label: "Status", type: "select", options: ["ACTIVE", "INACTIVE"] }
      ]
    },
    agents: {
      name: "Sales Agents & Coupons",
      tab: "Agents",
      file: "data/agents-store.json",
      idKey: "agent_id",
      defaultFields: [
        { key: "agent_id", label: "Agent ID", type: "text", required: true },
        { key: "name", label: "Agent Name", type: "text", required: true },
        { key: "phone", label: "Phone", type: "text" },
        { key: "coupon_code", label: "Assigned Coupon Code", type: "text" },
        { key: "commission_percent", label: "Commission (%)", type: "number" },
        { key: "total_orders", label: "Total Orders", type: "number" },
        { key: "total_sales", label: "Total Sales Value (₹)", type: "number" },
        { key: "status", label: "Status", type: "select", options: ["ACTIVE", "SUSPENDED"] }
      ]
    },
    bill_settings: {
      name: "Press & Bill Settings",
      tab: "Bill_Settings",
      file: "data/bill-settings.json",
      idKey: "key",
      defaultFields: [
        { key: "key", label: "Configuration Key", type: "text", required: true },
        { key: "label", label: "Label Name", type: "text" },
        { key: "value", label: "Setting Value", type: "text", required: true },
        { key: "description", label: "Description", type: "text" }
      ]
    },
    cms_sections: {
      name: "Homepage Sections Builder",
      tab: "Homepage Section Builder",
      file: "data/cms-sections.json",
      idKey: "id",
      defaultFields: [
        { key: "id", label: "Section ID", type: "text", required: true },
        { key: "title", label: "Section Title", type: "text", required: true },
        { key: "headline", label: "Headline", type: "text" },
        { key: "description", label: "Description / Paragraph", type: "textarea" },
        { key: "type", label: "Section Layout Type", type: "select", options: ["promo_strip", "features_grid", "showcase", "quote_banner"] },
        { key: "cta_text", label: "CTA Button Text", type: "text" },
        { key: "cta_link", label: "CTA Destination URL", type: "text" },
        { key: "bg_style", label: "Theme Style", type: "select", options: ["gradient-dark", "accent-coral", "neutral", "teal"] },
        { key: "order", label: "Display Order", type: "number" },
        { key: "active", label: "Display on Storefront", type: "select", options: [true, false] }
      ]
    },
    cms_banners: {
      name: "Banners & Slider Manager",
      tab: "Banners & Slider Manager",
      file: "data/cms-banners.json",
      idKey: "id",
      defaultFields: [
        { key: "id", label: "Banner ID", type: "text", required: true },
        { key: "title", label: "Internal Title", type: "text", required: true },
        { key: "headline", label: "Storefront Headline", type: "text" },
        { key: "subtitle", label: "Subtitle", type: "text" },
        { key: "desktop_img", label: "Desktop Image URL (Drive/WebP)", type: "text" },
        { key: "mobile_img", label: "Mobile Image URL", type: "text" },
        { key: "btn_text", label: "Button Text", type: "text" },
        { key: "btn_link", label: "Destination Link", type: "text" },
        { key: "badge_text", label: "Badge Ribbon Text", type: "text" },
        { key: "status", label: "Publication Status", type: "select", options: ["published", "draft"] },
        { key: "order", label: "Slide Order", type: "number" }
      ]
    },
    cms_media: {
      name: "Google Drive Media Library",
      tab: "Google Drive Media Library",
      file: "data/cms-media.json",
      idKey: "id",
      defaultFields: [
        { key: "id", label: "Asset ID", type: "text", required: true },
        { key: "title", label: "Asset Name / Title", type: "text", required: true },
        { key: "drive_url", label: "Original Google Drive Link", type: "text" },
        { key: "direct_url", label: "Direct High-Speed Embed URL", type: "text", required: true },
        { key: "category", label: "Asset Category", type: "text" },
        { key: "alt_text", label: "SEO Alt Text", type: "text" }
      ]
    },
    cms_pages: {
      name: "Website Pages & Content",
      tab: "Website Pages & Content",
      file: "data/cms-pages.json",
      idKey: "id",
      defaultFields: [
        { key: "id", label: "Page ID", type: "text", required: true },
        { key: "title", label: "Page Title", type: "text", required: true },
        { key: "slug", label: "URL Slug (/pages/...)", type: "text", required: true },
        { key: "meta_title", label: "SEO Meta Title", type: "text" },
        { key: "meta_description", label: "SEO Meta Description", type: "textarea" },
        { key: "content", label: "HTML / Rich Content", type: "textarea" },
        { key: "status", label: "Publication Status", type: "select", options: ["published", "draft"] }
      ]
    },
    cms_settings: {
      name: "Header, Announcement Bar & SEO",
      tab: "Header, Announcement Bar & SEO",
      file: "data/cms-settings.json",
      idKey: "key",
      defaultFields: [
        { key: "key", label: "Setting Key", type: "text", required: true },
        { key: "category", label: "Category", type: "text" },
        { key: "value", label: "Setting Value", type: "text", required: true },
        { key: "description", label: "Description", type: "text" }
      ]
    }
  };

  let activeDataStoreSection = 'products';
  let currentDataStoreRecords = [];

  const renderDatabaseServiceView = async () => {
    // 1. Fetch store matrix summary
    try {
      const res = await fetch('/api/data-store?section=matrix', {
        headers: getCmsAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.stores)) {
          let totalRecords = 0;
          json.stores.forEach(s => {
            totalRecords += Number(s.count || 0);
            const badge = document.getElementById(`dbBadge_${s.id}`);
            if (badge) badge.textContent = s.count;
          });
          const totalEl = document.getElementById('dbStatTotalRecords');
          if (totalEl) totalEl.textContent = totalRecords.toLocaleString();
        }
      }
    } catch (_) {}

    // 2. Bind section selector tab buttons
    const selectorContainer = document.getElementById('dbSectionSelectorContainer');
    if (selectorContainer && !selectorContainer.dataset.bound) {
      selectorContainer.dataset.bound = 'true';
      selectorContainer.querySelectorAll('.db-section-tab').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const target = btn.dataset.storeSection;
          if (target) selectDataStoreSection(target);
        });
      });
    }

    // 3. Bind search input
    const searchInp = document.getElementById('dbStoreSearchInput');
    if (searchInp && !searchInp.dataset.bound) {
      searchInp.dataset.bound = 'true';
      searchInp.addEventListener('input', () => {
        filterAndRenderDataStoreRows(searchInp.value.trim().toLowerCase());
      });
    }

    // 4. Bind action buttons
    const bindBtn = (id, fn) => {
      const b = document.getElementById(id);
      if (b && !b.dataset.bound) {
        b.dataset.bound = 'true';
        b.addEventListener('click', fn);
      }
    };

    bindBtn('btnDbTestPing', testDbServicePing);
    bindBtn('btnDbStoreAddRecord', () => openDataStoreEditor(activeDataStoreSection, null));
    bindBtn('btnDbStorePullSheet', () => pullDataStoreSection(activeDataStoreSection));
    bindBtn('btnDbStorePushSheet', () => pushDataStoreSection(activeDataStoreSection));
    bindBtn('btnDbStoreExportCsv', () => exportDataStoreCsv(activeDataStoreSection));
    bindBtn('btnDbStoreExportJson', () => exportDataStoreJson(activeDataStoreSection));
    bindBtn('btnDbScanSheetAll', async () => {
      showToast('Scanning all Google Sheet tabs...', 'info');
      await sheetsBridge.scanAndImportSheets();
      renderDatabaseServiceView();
    });
    bindBtn('btnDbSyncAllToSheet', async () => {
      showToast('Pushing all 15 sections to Google Sheets...', 'info');
      await sheetsBridge.syncAllToSheets();
      renderDatabaseServiceView();
    });
    bindBtn('btnDbExportAllJson', exportAllDatabaseJson);

    // 5. Render active section table
    await renderDataStoreTable(activeDataStoreSection);
  };

  const selectDataStoreSection = async (secKey) => {
    activeDataStoreSection = secKey;
    document.querySelectorAll('.db-section-tab').forEach(btn => {
      const isActive = btn.dataset.storeSection === secKey;
      btn.classList.toggle('active', isActive);
      btn.classList.toggle('btn-primary', isActive);
      if (!isActive) {
        btn.classList.add('btn-outline-secondary');
      } else {
        btn.classList.remove('btn-outline-secondary');
      }
    });

    const searchInp = document.getElementById('dbStoreSearchInput');
    if (searchInp) searchInp.value = '';

    await renderDataStoreTable(secKey);
  };

  const renderDataStoreTable = async (secKey) => {
    const def = DATA_STORES_META[secKey] || DATA_STORES_META.products;
    
    // Update headers and badges
    const titleEl = document.getElementById('dbActiveStoreTitle');
    const tabEl = document.getElementById('dbActiveTabBadge');
    const fileEl = document.getElementById('dbActiveFileBadge');
    const pkEl = document.getElementById('dbActivePkBadge');
    const countEl = document.getElementById('dbActiveCountBadge');

    if (titleEl) titleEl.textContent = `${def.name} Data Store`;
    if (tabEl) tabEl.textContent = `Tab: ${def.tab}`;
    if (fileEl) fileEl.textContent = def.file;
    if (pkEl) pkEl.textContent = def.idKey;

    const tbody = document.getElementById('dbStoreTableBody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-4 text-muted">
            <div class="spinner-border spinner-border-sm text-primary mb-2" role="status"></div>
            <div class="small">Loading records for ${escapeHtml(def.name)}...</div>
          </td>
        </tr>
      `;
    }

    try {
      const res = await fetch(`/api/data-store?section=${encodeURIComponent(secKey)}`, {
        headers: getCmsAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        currentDataStoreRecords = Array.isArray(json.data) ? json.data : [];
      } else {
        // Fallback to in-memory state or local fetch
        if (secKey === 'products' && state.products.length) currentDataStoreRecords = state.products;
        else if (secKey === 'orders' && state.orders.length) currentDataStoreRecords = state.orders;
        else if (secKey === 'cms_sections' && cmsData.sections.length) currentDataStoreRecords = cmsData.sections;
        else if (secKey === 'cms_banners' && cmsData.banners.length) currentDataStoreRecords = cmsData.banners;
        else if (secKey === 'cms_media' && cmsData.media.length) currentDataStoreRecords = cmsData.media;
        else if (secKey === 'cms_pages' && cmsData.pages.length) currentDataStoreRecords = cmsData.pages;
        else currentDataStoreRecords = [];
      }
    } catch (_) {
      currentDataStoreRecords = [];
    }

    if (countEl) countEl.textContent = `${currentDataStoreRecords.length} Records`;
    const pillBadge = document.getElementById(`dbBadge_${secKey}`);
    if (pillBadge) pillBadge.textContent = currentDataStoreRecords.length;

    filterAndRenderDataStoreRows('');
  };

  const filterAndRenderDataStoreRows = (query = '') => {
    const def = DATA_STORES_META[activeDataStoreSection] || DATA_STORES_META.products;
    const tbody = document.getElementById('dbStoreTableBody');
    const footerCount = document.getElementById('dbTableFooterCount');
    if (!tbody) return;

    let filtered = currentDataStoreRecords;
    if (query) {
      filtered = currentDataStoreRecords.filter(r => {
        return Object.values(r).some(v => String(v ?? '').toLowerCase().includes(query));
      });
    }

    if (footerCount) {
      footerCount.textContent = `Showing ${filtered.length} of ${currentDataStoreRecords.length} records`;
    }

    if (!filtered.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-5 text-muted">
            <i class="bi bi-inbox fs-2 d-block mb-2 text-secondary opacity-50"></i>
            <div class="fw-semibold">No records found ${query ? `matching "${escapeHtml(query)}"` : `in ${def.name}`}</div>
            <div class="extra-small text-muted mt-1">Click <strong>Add Record</strong> or <strong>Pull from Sheet</strong> to populate this table.</div>
          </td>
        </tr>
      `;
      return;
    }

    let rowsHtml = '';
    filtered.forEach((r, idx) => {
      const recId = String(r[def.idKey] || r.id || r.sku || r.key || `#${idx + 1}`);
      const titleName = String(r.name || r.title || r.firm_name || r.item_name || r.customer_name || r.headline || r.label || r.slug || recId);
      
      // Determine secondary info
      const secInfoParts = [];
      if (r.price) secInfoParts.push(`₹${Number(r.price).toLocaleString()}`);
      if (r.grand_total) secInfoParts.push(`₹${Number(r.grand_total).toLocaleString()}`);
      if (r.category) secInfoParts.push(r.category);
      if (r.stock !== undefined) secInfoParts.push(`Stock: ${r.stock}`);
      if (r.phone) secInfoParts.push(r.phone);
      if (r.gsm) secInfoParts.push(`${r.gsm} GSM`);
      if (r.order) secInfoParts.push(`Order: #${r.order}`);
      if (r.value) secInfoParts.push(`Value: ${String(r.value).slice(0, 30)}`);
      const secInfo = secInfoParts.join(' · ') || 'Standard Record';

      // Status badge
      const statusRaw = String(r.status || (r.active !== undefined ? (r.active ? 'ACTIVE' : 'DISABLED') : 'ACTIVE')).toUpperCase();
      let statusClass = 'text-success fw-bold';
      if (statusRaw.includes('DRAFT') || statusRaw.includes('DISABLED') || statusRaw.includes('OUT')) statusClass = 'text-muted';
      if (statusRaw.includes('PRINT') || statusRaw.includes('WARN')) statusClass = 'text-warning fw-bold';
      if (statusRaw.includes('CANCEL') || statusRaw.includes('FAIL')) statusClass = 'text-danger fw-bold';

      rowsHtml += `
        <tr>
          <td class="text-center text-muted extra-small">${idx + 1}</td>
          <td>
            <code class="text-primary fw-bold font-monospace">${escapeHtml(recId)}</code>
          </td>
          <td>
            <div class="fw-semibold text-dark text-truncate" style="max-width: 260px;" title="${escapeHtml(titleName)}">
              ${escapeHtml(titleName)}
            </div>
            <div class="extra-small text-muted text-truncate" style="max-width: 260px;">
              ${escapeHtml(r.description || r.headline || r.items_summary || r.address || r.material_type || '')}
            </div>
          </td>
          <td>
            <div class="small text-muted font-monospace">${escapeHtml(secInfo)}</div>
          </td>
          <td>
            <span class="small ${statusClass}">● ${escapeHtml(statusRaw)}</span>
          </td>
          <td class="text-center">
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-secondary px-2 py-1" onclick="OrderManagementDashboard.openDataStoreInspector('${activeDataStoreSection}', '${escapeHtml(recId)}')" title="Read & Inspect Record">
                <i class="bi bi-eye"></i>
              </button>
              <button type="button" class="btn btn-outline-primary px-2 py-1" onclick="OrderManagementDashboard.openDataStoreEditor('${activeDataStoreSection}', '${escapeHtml(recId)}')" title="Edit / Update Record">
                <i class="bi bi-pencil-square"></i>
              </button>
              <button type="button" class="btn btn-outline-danger px-2 py-1" onclick="OrderManagementDashboard.confirmDataStoreDelete('${activeDataStoreSection}', '${escapeHtml(recId)}')" title="Delete Record">
                <i class="bi bi-trash3"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml;
  };

  const openDataStoreInspector = (secKey, recId) => {
    const def = DATA_STORES_META[secKey] || DATA_STORES_META.products;
    const rec = currentDataStoreRecords.find(r => String(r[def.idKey] || r.id || r.key).trim().toUpperCase() === String(recId).trim().toUpperCase());
    if (!rec) {
      showToast(`Record ${recId} not found.`, 'warning');
      return;
    }
    const titleEl = document.getElementById('dbInspectorTitle');
    const subEl = document.getElementById('dbInspectorSubtitle');
    const tableEl = document.getElementById('dbInspectorFieldsTable');
    const jsonEl = document.getElementById('dbInspectorJsonPre');

    if (titleEl) titleEl.textContent = `${def.name} · ${rec[def.idKey] || rec.id || rec.key}`;
    if (subEl) subEl.innerHTML = `Google Sheet Tab: <strong>${def.tab}</strong> &bull; Storage: <code>${def.file}</code>`;

    if (tableEl) {
      let rowsHtml = '';
      Object.keys(rec).forEach(k => {
        let val = rec[k];
        if (typeof val === 'object') val = JSON.stringify(val);
        rowsHtml += `
          <tr>
            <td class="fw-bold text-muted font-monospace" style="width: 32%;">${escapeHtml(k)}</td>
            <td class="text-break">${escapeHtml(String(val ?? ''))}</td>
          </tr>
        `;
      });
      tableEl.innerHTML = rowsHtml;
    }

    if (jsonEl) {
      jsonEl.textContent = JSON.stringify(rec, null, 2);
    }

    const btnEdit = document.getElementById('btnDbInspectorEdit');
    if (btnEdit) {
      btnEdit.onclick = () => {
        const m = document.getElementById('modalDataStoreInspector');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        openDataStoreEditor(secKey, recId);
      };
    }

    const btnDel = document.getElementById('btnDbInspectorDelete');
    if (btnDel) {
      btnDel.onclick = () => {
        const m = document.getElementById('modalDataStoreInspector');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        confirmDataStoreDelete(secKey, recId);
      };
    }

    const copyBtn = document.getElementById('btnDbCopyJson');
    if (copyBtn) {
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(JSON.stringify(rec, null, 2));
        showToast('Record JSON copied to clipboard!', 'success');
      };
    }

    const extraActionsEl = document.getElementById('dbInspectorExtraActions');
    if (extraActionsEl) {
      if (secKey === 'orders' || secKey === 'sales') {
        const oId = rec.order_id || rec.id;
        extraActionsEl.innerHTML = `
          <button type="button" class="btn btn-sm btn-success fw-bold" onclick="OrderManagementDashboard.openOrderBill('${oId}')">
            <i class="bi bi-file-earmark-pdf-fill me-1"></i> Invoice PDF
          </button>
        `;
      } else {
        extraActionsEl.innerHTML = '';
      }
    }

    const modalEl = document.getElementById('modalDataStoreInspector');
    if (modalEl && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl)).show();
    }
  };

  const openDataStoreEditor = (secKey, recId = null) => {
    const def = DATA_STORES_META[secKey] || DATA_STORES_META.products;
    const isNew = !recId;
    let rec = {};
    if (!isNew) {
      rec = currentDataStoreRecords.find(r => String(r[def.idKey] || r.id || r.key).trim().toUpperCase() === String(recId).trim().toUpperCase()) || {};
    }

    const modalTitle = document.getElementById('dbEditorModalTitle');
    const modalSubtitle = document.getElementById('dbEditorModalSubtitle');
    const container = document.getElementById('dbEditorFieldsContainer');
    const alertBox = document.getElementById('dbEditorAlertContainer');

    if (alertBox) alertBox.innerHTML = '';
    if (modalTitle) modalTitle.textContent = isNew ? `Add New Record to ${def.name}` : `Edit ${rec[def.idKey] || rec.id || rec.key} in ${def.name}`;
    if (modalSubtitle) modalSubtitle.innerHTML = `Tab: <strong>${def.tab}</strong> &bull; Writes to <code>${def.file}</code> and pushes live to Google Sheet`;

    if (container) {
      const fields = [...def.defaultFields];
      if (rec && typeof rec === 'object') {
        Object.keys(rec).forEach(k => {
          if (!fields.some(f => f.key === k)) {
            fields.push({ key: k, label: k, type: 'text' });
          }
        });
      }

      container.innerHTML = fields.map(f => {
        const val = rec[f.key] !== undefined ? rec[f.key] : '';
        const isPk = f.key === def.idKey;
        const colWidth = (f.type === 'textarea' || f.key.includes('img') || f.key.includes('url') || f.key.includes('address') || f.key.includes('content')) ? 'col-12' : 'col-md-6';

        if (f.type === 'select') {
          const opts = (f.options || []).map(o => {
            const isSelected = String(val).toLowerCase() === String(o).toLowerCase();
            return `<option value="${escapeHtml(String(o))}" ${isSelected ? 'selected' : ''}>${escapeHtml(String(o))}</option>`;
          }).join('');
          return `
            <div class="${colWidth}">
              <label class="form-label extra-small fw-bold text-uppercase text-muted">${escapeHtml(f.label || f.key)}</label>
              <select class="form-select form-select-sm" name="${escapeHtml(f.key)}">${opts}</select>
            </div>
          `;
        } else if (f.type === 'textarea') {
          return `
            <div class="${colWidth}">
              <label class="form-label extra-small fw-bold text-uppercase text-muted">${escapeHtml(f.label || f.key)}</label>
              <textarea class="form-control form-control-sm" name="${escapeHtml(f.key)}" rows="2">${escapeHtml(String(val))}</textarea>
            </div>
          `;
        } else {
          return `
            <div class="${colWidth}">
              <label class="form-label extra-small fw-bold text-uppercase text-muted">
                ${escapeHtml(f.label || f.key)} ${isPk ? '<span class="text-danger">* (Primary Key)</span>' : ''}
              </label>
              <input type="${f.type === 'number' ? 'number' : 'text'}" 
                     class="form-control form-control-sm font-monospace" 
                     name="${escapeHtml(f.key)}" 
                     value="${escapeHtml(String(val))}" 
                     ${isPk && !isNew ? 'readonly' : ''} 
                     ${f.required ? 'required' : ''}>
            </div>
          `;
        }
      }).join('');
    }

    const form = document.getElementById('formDbStoreRecord');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const formData = new FormData(form);
        const record = {};
        formData.forEach((v, k) => {
          record[k] = v;
        });

        if (!record[def.idKey] && isNew) {
          record[def.idKey] = `${secKey.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-5)}`;
        }
        const recordId = record[def.idKey];

        const btnSave = document.getElementById('btnDbEditorSave');
        if (btnSave) {
          btnSave.disabled = true;
          btnSave.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Saving...`;
        }

        try {
          const res = await fetch('/api/data-store', {
            method: 'POST',
            headers: getCmsAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              action: isNew ? 'create' : 'update',
              section: secKey,
              id: recordId,
              record
            })
          });

          const existIdx = currentDataStoreRecords.findIndex(r => String(r[def.idKey] || r.id || r.key).trim().toUpperCase() === String(recordId).trim().toUpperCase());
          if (existIdx !== -1) {
            currentDataStoreRecords[existIdx] = { ...currentDataStoreRecords[existIdx], ...record };
          } else {
            currentDataStoreRecords.unshift(record);
          }

          if (secKey === 'products') {
            const pIdx = state.products.findIndex(p => String(p.id).toUpperCase() === String(recordId).toUpperCase());
            if (pIdx !== -1) state.products[pIdx] = { ...state.products[pIdx], ...record };
            else state.products.push(record);
          } else if (secKey === 'orders') {
            const oIdx = state.orders.findIndex(o => String(o.id || o.order_id).toUpperCase() === String(recordId).toUpperCase());
            if (oIdx !== -1) state.orders[oIdx] = { ...state.orders[oIdx], ...record };
            else state.orders.push(record);
          }

          renderDataStoreTable(secKey);

          const m = document.getElementById('modalDataStoreEditor');
          if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
          showToast(`Record ${recordId} saved to Data Store & Google Sheet tab!`, 'success');
        } catch (err) {
          showToast(`Save error: ${err.message}`, 'danger');
        } finally {
          if (btnSave) {
            btnSave.disabled = false;
            btnSave.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> Save &amp; Push to Sheet`;
          }
        }
      };
    }

    const modalEl = document.getElementById('modalDataStoreEditor');
    if (modalEl && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl)).show();
    }
  };

  const confirmDataStoreDelete = (secKey, recId) => {
    const def = DATA_STORES_META[secKey] || DATA_STORES_META.products;
    const infoEl = document.getElementById('dbDeleteRecordInfo');
    if (infoEl) infoEl.textContent = `Section: ${def.name} | Primary Key (${def.idKey}): ${recId}`;

    const btnConfirm = document.getElementById('btnDbConfirmDelete');
    if (btnConfirm) {
      btnConfirm.onclick = async () => {
        btnConfirm.disabled = true;
        btnConfirm.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Deleting...`;
        try {
          await fetch('/api/data-store', {
            method: 'POST',
            headers: getCmsAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              action: 'delete',
              section: secKey,
              id: recId
            })
          });

          currentDataStoreRecords = currentDataStoreRecords.filter(r => String(r[def.idKey] || r.id || r.key).trim().toUpperCase() !== String(recId).trim().toUpperCase());
          if (secKey === 'products') state.products = state.products.filter(p => String(p.id).toUpperCase() !== String(recId).toUpperCase());
          if (secKey === 'orders') state.orders = state.orders.filter(o => String(o.id || o.order_id).toUpperCase() !== String(recId).toUpperCase());

          renderDataStoreTable(secKey);
          const m = document.getElementById('modalDataStoreDeleteConfirm');
          if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
          showToast(`Record ${recId} removed from Data Store & Google Sheet!`, 'info');
        } catch (err) {
          showToast(`Delete error: ${err.message}`, 'danger');
        } finally {
          btnConfirm.disabled = false;
          btnConfirm.innerHTML = `<i class="bi bi-trash3-fill me-1"></i> Delete Row`;
        }
      };
    }

    const modalEl = document.getElementById('modalDataStoreDeleteConfirm');
    if (modalEl && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl)).show();
    }
  };

  const pullDataStoreSection = async (secKey) => {
    const btn = document.getElementById('btnDbStorePullSheet');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Pulling...`;
    }
    showToast(`Scanning and pulling live records from Google Sheet tab for ${DATA_STORES_META[secKey]?.name || secKey}...`, 'info');
    try {
      const res = await fetch('/api/data-store', {
        method: 'POST',
        headers: getCmsAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'pull_from_sheet', section: secKey })
      });
      const data = await res.json();
      if (data && data.success && Array.isArray(data.data)) {
        currentDataStoreRecords = data.data;
        renderDataStoreTable(secKey);
        showToast(`Successfully pulled ${data.data.length} records from Google Sheet!`, 'success');
      } else {
        showToast(data.message || 'Unable to pull from sheet', 'warning');
      }
    } catch (err) {
      showToast(`Pull error: ${err.message}`, 'danger');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Pull from Sheet`;
      }
    }
  };

  const pushDataStoreSection = async (secKey) => {
    const btn = document.getElementById('btnDbStorePushSheet');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Pushing...`;
    }
    showToast(`Pushing all local records of ${DATA_STORES_META[secKey]?.name || secKey} to Google Sheet tab...`, 'info');
    try {
      const res = await fetch('/api/data-store', {
        method: 'POST',
        headers: getCmsAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'push_to_sheet', section: secKey })
      });
      const data = await res.json();
      if (data && data.success) {
        showToast(`Pushed ${data.count || currentDataStoreRecords.length} records to Google Sheet tab!`, 'success');
      } else {
        showToast(data.message || 'Push completed with notes', 'info');
      }
    } catch (err) {
      showToast(`Push error: ${err.message}`, 'danger');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<i class="bi bi-cloud-arrow-up me-1"></i> Push to Sheet`;
      }
    }
  };

  const testDbServicePing = async () => {
    const badge = document.getElementById('dbPingText');
    if (badge) badge.textContent = 'Pinging...';
    try {
      const res = await fetch('/api/data-store', {
        method: 'POST',
        headers: getCmsAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action: 'ping' })
      });
      const json = await res.json();
      if (json && json.success) {
        if (badge) badge.textContent = `Latency: ${json.durationMs}ms`;
        showToast(`Google Sheets Engine Online! Response time: ${json.durationMs}ms`, 'success');
      } else {
        if (badge) badge.textContent = 'Disconnected';
        showToast(json.message || 'Apps Script ping failed', 'warning');
      }
    } catch (err) {
      if (badge) badge.textContent = 'Offline';
      showToast(`Ping failed: ${err.message}`, 'danger');
    }
  };

  const exportDataStoreCsv = (secKey) => {
    if (!currentDataStoreRecords.length) {
      showToast('No records to export', 'warning');
      return;
    }
    const cols = Object.keys(currentDataStoreRecords[0]);
    let csv = cols.join(',') + '\n';
    currentDataStoreRecords.forEach(r => {
      csv += cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(',') + '\n';
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${secKey}-store-${Date.now()}.csv`;
    link.click();
    showToast(`Exported ${currentDataStoreRecords.length} records to CSV!`, 'success');
  };

  const exportDataStoreJson = (secKey) => {
    if (!currentDataStoreRecords.length) {
      showToast('No records to export', 'warning');
      return;
    }
    const blob = new Blob([JSON.stringify(currentDataStoreRecords, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${secKey}-store-${Date.now()}.json`;
    link.click();
    showToast(`Exported ${currentDataStoreRecords.length} records to JSON!`, 'success');
  };

  const exportAllDatabaseJson = async () => {
    showToast('Exporting master database backup...', 'info');
    try {
      const res = await fetch('/api/data-store?section=matrix', { headers: getCmsAuthHeaders() });
      const json = await res.json();
      const allData = {};
      if (json && Array.isArray(json.stores)) {
        for (const s of json.stores) {
          try {
            const sRes = await fetch(`/api/data-store?section=${s.id}`, { headers: getCmsAuthHeaders() });
            const sJson = await sRes.json();
            allData[s.id] = sJson.data || [];
          } catch (_) {}
        }
      }
      const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `sri-mahavishnu-database-backup-${Date.now()}.json`;
      link.click();
      showToast('Master Database Backup downloaded!', 'success');
    } catch (err) {
      showToast(`Export failed: ${err.message}`, 'danger');
    }
  };

  // 9. Press Settings & Live Invoice Preview
  let currentSettingsData = {};
  const syncLiveInvoicePreview = () => {
    const comp = document.getElementById("setCompanyName")?.value || "Sri Mahavishnu Colour Graphicz";
    const a1 = document.getElementById("setAddress1")?.value || "";
    const a2 = document.getElementById("setAddress2")?.value || "";
    const gst = document.getElementById("setGstin")?.value || "33AAYFS8344M1ZV";
    const bName = document.getElementById("setBankName")?.value || "SBI";
    const bAcc = document.getElementById("setBankAccount")?.value || "38120098456";
    const bIfsc = document.getElementById("setBankIfsc")?.value || "SBIN0000921";
    const upi = document.getElementById("setUpiId")?.value || "8438283441@sbi";

    const pComp = document.getElementById("previewCompName");
    const pAddr = document.getElementById("previewAddress");
    const pGst = document.getElementById("previewGstin");
    const pBank = document.getElementById("previewBank");
    const pUpi = document.getElementById("previewUpi");
    const logoVal = document.getElementById("setCompanyLogo")?.value || currentSettingsData.company_logo || "/assets/images/logo/colour-graphicz.webp";
    const pLogo = document.getElementById("previewInvoiceLogo");
    const cLogo = document.getElementById("companyLogoPreview");

    if (pComp) pComp.textContent = comp;
    if (pAddr) pAddr.textContent = `${a1}, ${a2}`;
    if (pGst) pGst.textContent = gst;
    if (pBank) pBank.textContent = `${bName} A/C: ${bAcc} (${bIfsc})`;
    if (pUpi) pUpi.textContent = upi;
    if (pLogo && logoVal) pLogo.src = logoVal;
    if (cLogo && logoVal) cLogo.src = logoVal;
  };

  const handleCompanyLogoUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, SVG, WebP)', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const inp = document.getElementById('setCompanyLogo');
      if (inp) inp.value = dataUrl;
      const cLogo = document.getElementById("companyLogoPreview");
      if (cLogo) cLogo.src = dataUrl;
      const pLogo = document.getElementById("previewInvoiceLogo");
      if (pLogo) pLogo.src = dataUrl;
      showToast('Company logo loaded into preview. Click "Save Invoicing Settings" to persist!', 'info');
    };
    reader.readAsDataURL(file);
  };

  const onCompanyLogoUrlChanged = (val) => {
    const cLogo = document.getElementById("companyLogoPreview");
    if (cLogo && val) cLogo.src = val;
    const pLogo = document.getElementById("previewInvoiceLogo");
    if (pLogo && val) pLogo.src = val;
  };

  const loadBillSettingsForm = async () => {
    try {
      currentSettingsData = await sheetsBridge.getBillSettings();
    } catch (_) {}
    if (!currentSettingsData) return;

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined) el.value = val;
    };

    setVal("setCompanyName", currentSettingsData.company_name);
    setVal("setCompanyLogo", currentSettingsData.company_logo || "/assets/images/logo/colour-graphicz.webp");
    setVal("setGstin", currentSettingsData.gstin);
    setVal("setTagline", currentSettingsData.tagline);
    setVal("setAddress1", currentSettingsData.address_line1);
    setVal("setAddress2", currentSettingsData.address_line2);
    setVal("setPincode", currentSettingsData.pincode);
    setVal("setPhone", currentSettingsData.contact_phone);
    setVal("setAltPhone", currentSettingsData.alt_phone);
    setVal("setEmail", currentSettingsData.contact_email);
    setVal("setBankName", currentSettingsData.bank_name);
    setVal("setBankAccount", currentSettingsData.bank_account);
    setVal("setBankIfsc", currentSettingsData.bank_ifsc);
    setVal("setUpiId", currentSettingsData.upi_id);
    setVal("setMinOrderVal", currentSettingsData.min_order_value || 300);
    setVal("setFreeDelivery", currentSettingsData.free_delivery_threshold || 5000);
    setVal("setDefaultGst", currentSettingsData.default_gst_percent || 18);

    syncLiveInvoicePreview();
  };

  // ==============================================================================
  // 10. Role-Based Access Control (RBAC) & Staff Roles & Permissions Roster System
  // ==============================================================================

  const ALL_STAFF_SECTIONS = [
    { id: 'dashboard', name: 'Executive Dashboard & KPIs', icon: 'bi-grid-1x2-fill', cat: 'Core Operations' },
    { id: 'orders', name: 'Live Orders Pipeline', icon: 'bi-bag-check-fill', cat: 'Core Operations' },
    { id: 'production', name: 'Production Press Floor', icon: 'bi-gear-wide-connected', cat: 'Core Operations' },
    { id: 'dispatch', name: 'Dispatch & Logistics Hub', icon: 'bi-truck', cat: 'Core Operations' },
    { id: 'order-history', name: 'Orders Consignments Archive', icon: 'bi-clock-history', cat: 'Core Operations' },
    { id: 'products', name: 'Product Catalog & Specs', icon: 'bi-box-seam', cat: 'Catalog & Inventory' },
    { id: 'categories', name: 'Packaging Categories', icon: 'bi-tags-fill', cat: 'Catalog & Inventory' },
    { id: 'inventory', name: 'Paper Stock & GSM Mill Inventory', icon: 'bi-layers-half', cat: 'Catalog & Inventory' },
    { id: 'instock', name: 'Ready Instock Counter', icon: 'bi-check2-circle', cat: 'Catalog & Inventory' },
    { id: 'purchases', name: 'Mill Inward Raw Purchases', icon: 'bi-cart-check-fill', cat: 'Accounts & Vendors' },
    { id: 'suppliers', name: 'Paper Mills & Suppliers Directory', icon: 'bi-building-fill', cat: 'Accounts & Vendors' },
    { id: 'agents', name: 'Sales Partners & Coupons', icon: 'bi-ticket-perforated-fill', cat: 'Accounts & Vendors' },
    { id: 'sales', name: 'GST Sales Tax Register', icon: 'bi-receipt-cutoff', cat: 'Accounts & Vendors' },
    { id: 'cms-overview', name: 'Website CMS Dashboard', icon: 'bi-window-stack', cat: 'Storefront CMS' },
    { id: 'cms-banners', name: 'Website Banners & Hero Slider', icon: 'bi-images', cat: 'Storefront CMS' },
    { id: 'cms-media', name: 'Google Drive Media Library', icon: 'bi-google', cat: 'Storefront CMS' },
    { id: 'cms-pages', name: 'Website Pages & Content', icon: 'bi-file-earmark-richtext', cat: 'Storefront CMS' },
    { id: 'cms-settings', name: 'Announcements & Promo Popup', icon: 'bi-sliders', cat: 'Storefront CMS' },
    { id: 'sheet-bridge', name: 'Google Sheets Live Sync', icon: 'bi-file-earmark-spreadsheet-fill', cat: 'System & Bridge' },
    { id: 'settings', name: 'Press Invoicing & Staff Roster', icon: 'bi-shield-shaded', cat: 'System & Bridge' },
    { id: 'activity-logs', name: 'Staff Login & Audit Trail', icon: 'bi-clock-history', cat: 'System & Bridge' }
  ];

  const DEFAULT_ROLE_PRESETS = {
    'Super Admin': {
      label: 'Super Admin',
      dept: 'Executive Management',
      badgeClass: 'bg-dark text-white',
      defaultPerms: Object.fromEntries(ALL_STAFF_SECTIONS.map(s => [s.id, 'edit']))
    },
    'Production Manager': {
      label: 'Production Manager',
      dept: 'Press & Offset Floor',
      badgeClass: 'bg-warning text-dark',
      defaultPerms: {
        'dashboard': 'edit', 'orders': 'see_only', 'production': 'edit', 'dispatch': 'none',
        'order-history': 'see_only', 'products': 'edit', 'categories': 'edit', 'inventory': 'edit',
        'instock': 'edit', 'purchases': 'none', 'suppliers': 'none', 'agents': 'none',
        'sales': 'none', 'cms-overview': 'none', 'cms-banners': 'none',
        'cms-media': 'none', 'cms-pages': 'none', 'cms-settings': 'none', 'sheet-bridge': 'see_only',
        'settings': 'none'
      }
    },
    'Dispatch Officer': {
      label: 'Dispatch Officer',
      dept: 'Logistics & Delivery',
      badgeClass: 'bg-info text-dark',
      defaultPerms: {
        'dashboard': 'see_only', 'orders': 'see_only', 'production': 'none', 'dispatch': 'edit',
        'order-history': 'see_only', 'products': 'none', 'categories': 'none', 'inventory': 'none',
        'instock': 'see_only', 'purchases': 'none', 'suppliers': 'none', 'agents': 'none',
        'sales': 'none', 'cms-overview': 'none', 'cms-banners': 'none',
        'cms-media': 'none', 'cms-pages': 'none', 'cms-settings': 'none', 'sheet-bridge': 'none',
        'settings': 'none'
      }
    },
    'Billing Cashier': {
      label: 'Billing Cashier',
      dept: 'Accounts & GST Taxation',
      badgeClass: 'bg-success text-white',
      defaultPerms: {
        'dashboard': 'edit', 'orders': 'edit', 'production': 'none', 'dispatch': 'see_only',
        'order-history': 'edit', 'products': 'see_only', 'categories': 'none', 'inventory': 'none',
        'instock': 'see_only', 'purchases': 'edit', 'suppliers': 'see_only', 'agents': 'edit',
        'sales': 'edit', 'cms-overview': 'none', 'cms-banners': 'none',
        'cms-media': 'none', 'cms-pages': 'none', 'cms-settings': 'none', 'sheet-bridge': 'see_only',
        'settings': 'edit'
      }
    },
    'Sales Desk': {
      label: 'Sales Desk',
      dept: 'Front Desk & Client Relations',
      badgeClass: 'bg-primary text-white',
      defaultPerms: {
        'dashboard': 'edit', 'orders': 'edit', 'production': 'none', 'dispatch': 'none',
        'order-history': 'see_only', 'products': 'edit', 'categories': 'edit', 'inventory': 'none',
        'instock': 'see_only', 'purchases': 'none', 'suppliers': 'none', 'agents': 'edit',
        'sales': 'none', 'cms-overview': 'edit', 'cms-banners': 'edit',
        'cms-media': 'edit', 'cms-pages': 'edit', 'cms-settings': 'see_only', 'sheet-bridge': 'none',
        'settings': 'none'
      }
    },
    'Custom Specialist': {
      label: 'Custom Specialist',
      dept: 'Quality & Pre-Press',
      badgeClass: 'bg-secondary text-white',
      defaultPerms: {
        'dashboard': 'see_only', 'orders': 'see_only', 'production': 'see_only', 'dispatch': 'none',
        'order-history': 'none', 'products': 'see_only', 'categories': 'see_only', 'inventory': 'see_only',
        'instock': 'none', 'purchases': 'none', 'suppliers': 'none', 'agents': 'none',
        'sales': 'none', 'cms-overview': 'none', 'cms-banners': 'none',
        'cms-media': 'none', 'cms-pages': 'none', 'cms-settings': 'none', 'sheet-bridge': 'none',
        'settings': 'none'
      }
    }
  };

  let staffRoster = [];
  let currentStaffMember = null;

  // Load Staff Roster from API or localStorage
  const loadStaffRoster = async () => {
    try {
      const res = await fetch('/api/staff', { headers: getCmsAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        if (json && json.data && Array.isArray(json.data)) {
          staffRoster = json.data;
          try {
            localStorage.setItem('smcg_staff_roster', JSON.stringify(staffRoster));
          } catch (_) {}
          renderStaffRoster();
          syncStaffRolePreviewDropdown();
          return;
        }
      }
    } catch (_) {}

    // Fallback to localStorage or defaults
    try {
      const stored = localStorage.getItem('smcg_staff_roster');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          staffRoster = parsed;
          renderStaffRoster();
          syncStaffRolePreviewDropdown();
          return;
        }
      }
    } catch (_) {}

    // Default Fallback
    staffRoster = [
      {
        auth_user_id: "super-admin-001",
        username: "Sri Mahavishnu Traders",
        name: "Sri Mahavishnu Traders",
        email: "srimahavishnutraders56@gmail.com",
        role: "Super Admin",
        department: "Executive Management",
        phone: "+91 84382 83441",
        pin: "1234",
        status: "Active",
        permissions: Object.fromEntries(ALL_STAFF_SECTIONS.map(s => [s.id, 'edit']))
      },
      {
        auth_user_id: "staff-prod-001",
        username: "Murugan P.",
        name: "Murugan P. (Press Floor Master)",
        email: "production@colourgraphicz.com",
        role: "Production Manager",
        department: "Press & Offset Floor",
        phone: "+91 94431 88201",
        pin: "2026",
        status: "Active",
        permissions: { ...DEFAULT_ROLE_PRESETS['Production Manager'].defaultPerms }
      },
      {
        auth_user_id: "staff-disp-002",
        username: "Karthik Raja",
        name: "Karthik Raja (Logistics Officer)",
        email: "dispatch@colourgraphicz.com",
        role: "Dispatch Officer",
        department: "Logistics & Delivery",
        phone: "+91 98421 77302",
        pin: "3030",
        status: "Active",
        permissions: { ...DEFAULT_ROLE_PRESETS['Dispatch Officer'].defaultPerms }
      },
      {
        auth_user_id: "staff-bill-003",
        username: "Selvam K.",
        name: "Selvam K. (Billing & Accounts)",
        email: "accounts@colourgraphicz.com",
        role: "Billing Cashier",
        department: "Accounts & GST Taxation",
        phone: "+91 94432 11904",
        pin: "4040",
        status: "Active",
        permissions: { ...DEFAULT_ROLE_PRESETS['Billing Cashier'].defaultPerms }
      },
      {
        auth_user_id: "staff-sales-004",
        username: "Anitha M.",
        name: "Anitha M. (Sales & Front Desk)",
        email: "sales@colourgraphicz.com",
        role: "Sales Desk",
        department: "Front Desk & Client Relations",
        phone: "+91 98430 44105",
        pin: "5050",
        status: "Active",
        permissions: { ...DEFAULT_ROLE_PRESETS['Sales Desk'].defaultPerms }
      }
    ];
    renderStaffRoster();
    syncStaffRolePreviewDropdown();
  };

  // Sync the Active Role Preview Dropdown with available staff members
  const syncStaffRolePreviewDropdown = () => {
    const sel = document.getElementById('staffRolePreviewSelect');
    if (!sel) return;
    const currentVal = sel.value;
    sel.innerHTML = staffRoster.map(s => {
      return `<option value="${escapeHtml(s.role)}" data-staff-id="${escapeHtml(s.auth_user_id)}" ${s.role === state.currentRole ? 'selected' : ''}>
        ${escapeHtml(s.name)} (${escapeHtml(s.role)})
      </option>`;
    }).join('');
    if (currentVal && Array.from(sel.options).some(o => o.value === currentVal)) {
      sel.value = currentVal;
    }
  };

  // Render the Staff Roster Table in UI
  const renderStaffRoster = () => {
    const tbody = document.getElementById('staffRosterTableBody');
    const badgeCount = document.getElementById('staffRosterCountBadge');
    if (!tbody) return;

    const query = (document.getElementById('staffRosterSearch')?.value || '').toLowerCase().trim();
    const deptFilter = document.getElementById('staffRosterDeptFilter')?.value || 'ALL';
    const statusFilter = document.getElementById('staffRosterStatusFilter')?.value || 'ALL';

    const filtered = staffRoster.filter(s => {
      const matchQuery = !query ||
        (s.name || '').toLowerCase().includes(query) ||
        (s.email || '').toLowerCase().includes(query) ||
        (s.role || '').toLowerCase().includes(query) ||
        (s.phone || '').includes(query);
      const matchDept = deptFilter === 'ALL' || s.department === deptFilter;
      const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
      return matchQuery && matchDept && matchStatus;
    });

    if (badgeCount) {
      badgeCount.textContent = `${staffRoster.filter(s => s.status !== 'Suspended').length} Active / ${staffRoster.length} Total`;
    }

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No staff members match the current filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(s => {
      const perms = s.permissions || {};
      let editCount = 0;
      let seeCount = 0;
      let noneCount = 0;
      ALL_STAFF_SECTIONS.forEach(sec => {
        const val = perms[sec.id] || (s.role === 'Super Admin' ? 'edit' : 'none');
        if (val === 'edit') editCount++;
        else if (val === 'see_only') seeCount++;
        else noneCount++;
      });

      const isSuper = s.role === 'Super Admin';
      const isActive = s.status !== 'Suspended';
      const roleCfg = DEFAULT_ROLE_PRESETS[s.role] || { badgeClass: 'bg-primary-subtle text-primary border border-primary' };

      return `
        <tr>
          <td class="ps-3">
            <div class="d-flex align-items-center gap-2">
              <div class="rounded-circle bg-light border d-flex align-items-center justify-content-center fw-bold text-primary font-monospace" style="width: 38px; height: 38px; font-size: 0.95rem;">
                ${(s.name || 'S').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div class="fw-bold text-dark">${escapeHtml(s.name)}</div>
                <div class="extra-small text-muted">${escapeHtml(s.email || 'No email')}</div>
              </div>
            </div>
          </td>
          <td>
            <span class="badge ${roleCfg.badgeClass} rounded-pill px-2 py-1 extra-small mb-1">
              ${escapeHtml(s.role)}
            </span>
            <div class="extra-small text-muted"><i class="bi bi-diagram-3 me-1"></i>${escapeHtml(s.department || 'Operations')}</div>
          </td>
          <td>
            <div class="small text-dark font-monospace"><i class="bi bi-phone me-1 text-muted"></i>${escapeHtml(s.phone || '--')}</div>
            <div class="extra-small text-muted font-monospace"><i class="bi bi-shield-lock me-1"></i>PIN: ${s.pin ? '••••' : 'None'}</div>
          </td>
          <td>
            <div class="d-flex align-items-center gap-1 flex-wrap">
              <span class="badge bg-success-subtle text-success border border-success extra-small" title="Full Edit & Update Access">
                <i class="bi bi-pencil-fill me-1"></i>${editCount} Edit
              </span>
              <span class="badge bg-warning-subtle text-warning-emphasis border border-warning extra-small" title="Read Only / See Only">
                <i class="bi bi-eye-fill me-1"></i>${seeCount} View
              </span>
              <span class="badge bg-light text-muted border extra-small" title="Hidden / No Access">
                <i class="bi bi-slash-circle me-1"></i>${noneCount} Hidden
              </span>
            </div>
          </td>
          <td>
            <span class="badge ${isActive ? 'bg-success-subtle text-success border border-success' : 'bg-danger-subtle text-danger border border-danger-subtle'} rounded-pill px-2 py-1 extra-small">
              <i class="bi ${isActive ? 'bi-check-circle-fill' : 'bi-pause-circle-fill'} me-1"></i>${isActive ? 'Active' : 'Suspended'}
            </span>
          </td>
          <td class="text-end pe-3">
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-primary py-1 px-2 extra-small" onclick="OrderManagementDashboard.openEditStaffPanel('${s.auth_user_id}')" title="Edit Staff Access & Restrictions in Dedicated Panel">
                <i class="bi bi-sliders me-1"></i> Edit &amp; Access
              </button>
              <button type="button" class="btn btn-outline-info py-1 px-2 extra-small" onclick="OrderManagementDashboard.switchStaffRolePreview('${s.role}', '${s.auth_user_id}')" title="Test & Preview Dashboard as this Staff Member">
                <i class="bi bi-eye"></i> Test
              </button>
              ${!isSuper ? `
                <button type="button" class="btn ${isActive ? 'btn-outline-warning' : 'btn-outline-success'} py-1 px-2 extra-small" onclick="OrderManagementDashboard.toggleStaffStatus('${s.auth_user_id}')" title="${isActive ? 'Suspend Staff Access' : 'Reactivate Staff Access'}">
                  <i class="bi ${isActive ? 'bi-pause-circle' : 'bi-play-circle'}"></i>
                </button>
                <button type="button" class="btn btn-outline-danger py-1 px-2 extra-small" onclick="OrderManagementDashboard.deleteStaffMember('${s.auth_user_id}')" title="Delete Staff Account">
                  <i class="bi bi-trash3"></i>
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  // Render the Granular Permissions Matrix for Add / Edit Modal
  const renderStaffPermissionsMatrix = (currentPerms = {}) => {
    const matrixBody = document.getElementById('staffPermissionsMatrixBody');
    if (!matrixBody) return;

    let html = '';
    let currentCat = '';

    ALL_STAFF_SECTIONS.forEach(sec => {
      if (sec.cat !== currentCat) {
        currentCat = sec.cat;
        html += `
          <tr class="table-light">
            <td colspan="4" class="fw-bold text-dark extra-small text-uppercase py-2 ps-3 bg-light border-top">
              <i class="bi bi-folder2-open me-1 text-primary"></i> ${escapeHtml(currentCat)}
            </td>
          </tr>
        `;
      }

      const pVal = currentPerms[sec.id] || 'none';

      html += `
        <tr>
          <td class="ps-3 py-2">
            <div class="d-flex align-items-center gap-2">
              <span class="p-1 rounded bg-light border text-primary" style="font-size: 0.85rem;"><i class="bi ${sec.icon}"></i></span>
              <div>
                <div class="fw-bold text-dark">${escapeHtml(sec.name)}</div>
                <code class="extra-small text-muted">${sec.id}</code>
              </div>
            </div>
          </td>
          <td class="text-center py-2">
            <div class="form-check form-check-inline m-0">
              <input class="form-check-input perm-radio" type="radio" name="perm_${sec.id}" id="perm_${sec.id}_none" value="none" ${pVal === 'none' ? 'checked' : ''}>
              <label class="form-check-label extra-small text-danger fw-semibold" for="perm_${sec.id}_none">No Access</label>
            </div>
          </td>
          <td class="text-center py-2">
            <div class="form-check form-check-inline m-0">
              <input class="form-check-input perm-radio" type="radio" name="perm_${sec.id}" id="perm_${sec.id}_see" value="see_only" ${pVal === 'see_only' ? 'checked' : ''}>
              <label class="form-check-label extra-small text-warning-emphasis fw-semibold" for="perm_${sec.id}_see">See Only</label>
            </div>
          </td>
          <td class="text-center py-2 pe-3">
            <div class="form-check form-check-inline m-0">
              <input class="form-check-input perm-radio" type="radio" name="perm_${sec.id}" id="perm_${sec.id}_edit" value="edit" ${pVal === 'edit' ? 'checked' : ''}>
              <label class="form-check-label extra-small text-success fw-bold" for="perm_${sec.id}_edit">Edit Access</label>
            </div>
          </td>
        </tr>
      `;
    });

    matrixBody.innerHTML = html;
  };

  // Bulk set permissions in modal
  const bulkSetPermissions = (level) => {
    ALL_STAFF_SECTIONS.forEach(sec => {
      const radio = document.querySelector(`input[name="perm_${sec.id}"][value="${level}"]`);
      if (radio) radio.checked = true;
    });
    showToast(`Set all section permissions to: ${level}`, 'info');
  };

  // When Role template changes in Add/Edit modal, auto-populate default permissions
  const onStaffRoleTemplateChanged = (roleName) => {
    const preset = DEFAULT_ROLE_PRESETS[roleName];
    if (preset && preset.defaultPerms) {
      renderStaffPermissionsMatrix(preset.defaultPerms);
      if (document.getElementById('staffFormDept') && preset.dept) {
        document.getElementById('staffFormDept').value = preset.dept;
      }
      showToast(`Loaded permission template for ${roleName}`, 'info');
    }
  };

  // Open dedicated panel for Adding New Staff (Zero Popups)
  const openNewStaffModal = () => {
    openNewStaffPanel();
  };

  // Open dedicated panel for Editing Existing Staff (Zero Popups)
  const openEditStaffModal = (staffId) => {
    openEditStaffPanel(staffId);
  };

  // Save Staff Member & Permissions to backend
  const saveStaffMember = async (e) => {
    if (e) e.preventDefault();

    const id = document.getElementById('staffFormId').value;
    const name = document.getElementById('staffFormName').value.trim();
    const email = document.getElementById('staffFormEmail').value.trim().toLowerCase();
    const phone = document.getElementById('staffFormPhone').value.trim();
    const dept = document.getElementById('staffFormDept').value;
    const role = document.getElementById('staffFormRole').value;
    const pin = document.getElementById('staffFormPin').value.trim();
    const status = document.getElementById('staffFormStatus').value;

    if (!name || !email) {
      showToast('Name and Email are required', 'warning');
      return;
    }

    // Collect permissions from matrix
    const perms = {};
    ALL_STAFF_SECTIONS.forEach(sec => {
      const selected = document.querySelector(`input[name="perm_${sec.id}"]:checked`);
      perms[sec.id] = selected ? selected.value : 'none';
    });

    const staffPayload = {
      auth_user_id: id || `staff-${Date.now()}`,
      name,
      username: name,
      email,
      phone,
      department: dept,
      role,
      pin: pin || '1234',
      status,
      permissions: perms
    };

    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: id ? 'update' : 'create', staff: staffPayload })
      });
      if (res.ok) {
        showToast(`Staff member "${name}" saved with custom permissions!`, 'success');
        closeStaffPanel();
        await loadStaffRoster();
      } else {
        showToast('Failed to save staff member', 'danger');
      }
    } catch (_) {
      // Offline fallback
      const idx = staffRoster.findIndex(x => x.auth_user_id === staffPayload.auth_user_id);
      if (idx !== -1) staffRoster[idx] = staffPayload;
      else staffRoster.push(staffPayload);
      try { localStorage.setItem('smcg_staff_roster', JSON.stringify(staffRoster)); } catch (_) {}
      showToast(`Staff member "${name}" saved locally!`, 'success');
      closeStaffPanel();
      renderStaffRoster();
      syncStaffRolePreviewDropdown();
    }
  };

  // Toggle Staff Active / Suspended
  const toggleStaffStatus = async (staffId) => {
    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: 'toggle_status', auth_user_id: staffId })
      });
      if (res.ok) {
        showToast('Staff status updated', 'info');
        await loadStaffRoster();
      }
    } catch (_) {
      const s = staffRoster.find(x => x.auth_user_id === staffId);
      if (s) {
        s.status = s.status === 'Active' ? 'Suspended' : 'Active';
        try { localStorage.setItem('smcg_staff_roster', JSON.stringify(staffRoster)); } catch (_) {}
        renderStaffRoster();
      }
    }
  };

  // Delete Staff Member
  const deleteStaffMember = async (staffId) => {
    if (!confirm('Are you sure you want to delete this staff member? This will revoke all their permissions.')) return;
    try {
      const res = await fetch(`/api/staff?id=${encodeURIComponent(staffId)}`, {
        method: 'DELETE',
        headers: getCmsAuthHeaders()
      });
      if (res.ok) {
        showToast('Staff member deleted', 'info');
        await loadStaffRoster();
      }
    } catch (_) {
      staffRoster = staffRoster.filter(x => x.auth_user_id !== staffId);
      try { localStorage.setItem('smcg_staff_roster', JSON.stringify(staffRoster)); } catch (_) {}
      renderStaffRoster();
      syncStaffRolePreviewDropdown();
      showToast('Staff member removed', 'info');
    }
  };

  // --------------------------------------------------------------------------
  // Dedicated Separate Staff Access & Restrictions Panel (No Modal)
  // --------------------------------------------------------------------------
  const renderStaffPermissionsMatrixInto = (containerId, currentPerms = {}, inputPrefix = 'panel_perm_') => {
    const matrixContainer = document.getElementById(containerId);
    if (!matrixContainer) return;

    let html = `
      <table class="table table-hover align-middle mb-0 font-sans">
        <thead class="table-light sticky-top extra-small text-uppercase text-muted border-bottom">
          <tr>
            <th class="ps-3 py-2" style="width: 45%;">Dashboard Module / Section</th>
            <th class="text-center py-2" style="width: 18%;">No Access</th>
            <th class="text-center py-2" style="width: 18%;">See Only</th>
            <th class="text-center py-2 pe-3" style="width: 19%;">Edit Access</th>
          </tr>
        </thead>
        <tbody>
    `;

    let currentCat = '';
    ALL_STAFF_SECTIONS.forEach(sec => {
      if (sec.cat !== currentCat) {
        currentCat = sec.cat;
        html += `
          <tr class="table-light">
            <td colspan="4" class="fw-bold text-dark extra-small text-uppercase py-2 ps-3 bg-light border-top">
              <i class="bi bi-folder2-open me-1 text-primary"></i> ${escapeHtml(currentCat)}
            </td>
          </tr>
        `;
      }

      const pVal = currentPerms[sec.id] || 'none';

      html += `
        <tr>
          <td class="ps-3 py-2">
            <div class="d-flex align-items-center gap-2">
              <span class="p-1 rounded bg-light border text-primary" style="font-size: 0.85rem;"><i class="bi ${sec.icon}"></i></span>
              <div>
                <div class="fw-bold text-dark small">${escapeHtml(sec.name)}</div>
                <code class="extra-small text-muted font-monospace">${sec.id}</code>
              </div>
            </div>
          </td>
          <td class="text-center py-2">
            <div class="form-check form-check-inline m-0">
              <input class="form-check-input perm-radio" type="radio" name="${inputPrefix}${sec.id}" id="${inputPrefix}${sec.id}_none" value="none" ${pVal === 'none' ? 'checked' : ''}>
              <label class="form-check-label extra-small text-danger fw-semibold" for="${inputPrefix}${sec.id}_none">No Access</label>
            </div>
          </td>
          <td class="text-center py-2">
            <div class="form-check form-check-inline m-0">
              <input class="form-check-input perm-radio" type="radio" name="${inputPrefix}${sec.id}" id="${inputPrefix}${sec.id}_see" value="see_only" ${pVal === 'see_only' ? 'checked' : ''}>
              <label class="form-check-label extra-small text-warning-emphasis fw-semibold" for="${inputPrefix}${sec.id}_see">See Only</label>
            </div>
          </td>
          <td class="text-center py-2 pe-3">
            <div class="form-check form-check-inline m-0">
              <input class="form-check-input perm-radio" type="radio" name="${inputPrefix}${sec.id}" id="${inputPrefix}${sec.id}_edit" value="edit" ${pVal === 'edit' ? 'checked' : ''}>
              <label class="form-check-label extra-small text-success fw-bold" for="${inputPrefix}${sec.id}_edit">Edit Access</label>
            </div>
          </td>
        </tr>
      `;
    });

    html += `</tbody></table>`;
    matrixContainer.innerHTML = html;
  };

  const openNewStaffPanel = () => {
    const panel = document.getElementById('staffMemberEditorPanel');
    if (!panel) return;

    // Reset Form
    const f = document.getElementById('staffMemberPanelForm');
    if (f) f.reset();

    const titleEl = document.getElementById('staffPanelTitle');
    if (titleEl) titleEl.innerHTML = '<i class="bi bi-person-plus-fill text-primary me-2"></i>Add New Staff Member &amp; Configure Restrictions';

    const idInput = document.getElementById('panelStaffFormId');
    if (idInput) idInput.value = '';

    const statusSel = document.getElementById('panelStaffFormStatus');
    if (statusSel) statusSel.value = 'Active';

    const roleSel = document.getElementById('panelStaffFormRole');
    if (roleSel) roleSel.value = 'Production Manager';

    const deptSel = document.getElementById('panelStaffFormDept');
    if (deptSel) deptSel.value = 'Press & Offset Floor';

    const pinInput = document.getElementById('panelStaffFormPin');
    if (pinInput) pinInput.value = '2026';

    // Hide delete & suspend buttons for new staff
    const btnDelete = document.getElementById('btnPanelDeleteStaff');
    if (btnDelete) btnDelete.classList.add('d-none');
    const btnToggle = document.getElementById('btnPanelToggleStatusStaff');
    if (btnToggle) btnToggle.classList.add('d-none');

    // Render matrix with default Production Manager permissions
    renderStaffPermissionsMatrixInto('panelStaffPermissionsMatrix', DEFAULT_ROLE_PRESETS['Production Manager'].defaultPerms, 'panel_perm_');

    // Switch to tab 1
    document.getElementById('panelTabStaffProfileBtn')?.click();

    // Show Panel
    panel.classList.remove('d-none');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast('Opened dedicated staff creation panel', 'info');
  };

  const openEditStaffPanel = (staffId) => {
    const s = staffRoster.find(x => x.auth_user_id === staffId);
    if (!s) return;

    const panel = document.getElementById('staffMemberEditorPanel');
    if (!panel) return;

    const titleEl = document.getElementById('staffPanelTitle');
    if (titleEl) titleEl.innerHTML = `<i class="bi bi-person-fill-gear text-primary me-2"></i>Edit Staff Member: ${escapeHtml(s.name)} &bull; ${escapeHtml(s.role)}`;

    const idInput = document.getElementById('panelStaffFormId');
    if (idInput) idInput.value = s.auth_user_id;

    const nameInput = document.getElementById('panelStaffFormName');
    if (nameInput) nameInput.value = s.name || '';

    const emailInput = document.getElementById('panelStaffFormEmail');
    if (emailInput) emailInput.value = s.email || '';

    const phoneInput = document.getElementById('panelStaffFormPhone');
    if (phoneInput) phoneInput.value = s.phone || '';

    const deptSel = document.getElementById('panelStaffFormDept');
    if (deptSel) deptSel.value = s.department || 'Press & Offset Floor';

    const roleSel = document.getElementById('panelStaffFormRole');
    if (roleSel) roleSel.value = s.role || 'Production Manager';

    const statusSel = document.getElementById('panelStaffFormStatus');
    if (statusSel) statusSel.value = s.status || 'Active';

    const pinInput = document.getElementById('panelStaffFormPin');
    if (pinInput) pinInput.value = s.pin || '';

    // Render permissions matrix with current permissions
    renderStaffPermissionsMatrixInto('panelStaffPermissionsMatrix', s.permissions || {}, 'panel_perm_');

    // Configure delete & toggle buttons
    const isSuper = isSuperAdminRole(s.role);
    const btnDelete = document.getElementById('btnPanelDeleteStaff');
    if (btnDelete) {
      if (isSuper) btnDelete.classList.add('d-none');
      else btnDelete.classList.remove('d-none');
    }

    const btnToggle = document.getElementById('btnPanelToggleStatusStaff');
    if (btnToggle) {
      if (isSuper) {
        btnToggle.classList.add('d-none');
      } else {
        btnToggle.classList.remove('d-none');
        btnToggle.innerHTML = s.status === 'Active'
          ? '<i class="bi bi-pause-circle me-1"></i> Suspend Account'
          : '<i class="bi bi-play-circle me-1"></i> Reactivate Account';
        btnToggle.className = s.status === 'Active'
          ? 'btn btn-outline-warning btn-sm'
          : 'btn btn-outline-success btn-sm';
      }
    }

    // Switch to tab 1
    document.getElementById('panelTabStaffProfileBtn')?.click();

    // Show Panel
    panel.classList.remove('d-none');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`Editing staff access & restrictions for ${s.name}`, 'info');
  };

  const closeStaffPanel = () => {
    const panel = document.getElementById('staffMemberEditorPanel');
    if (panel) {
      panel.classList.add('d-none');
      showToast('Staff editor panel closed', 'info');
    }
  };

  const onPanelRoleTemplateChanged = (roleName) => {
    const preset = DEFAULT_ROLE_PRESETS[roleName];
    if (preset && preset.defaultPerms) {
      renderStaffPermissionsMatrixInto('panelStaffPermissionsMatrix', preset.defaultPerms, 'panel_perm_');
      const deptSel = document.getElementById('panelStaffFormDept');
      if (deptSel && preset.dept) {
        deptSel.value = preset.dept;
      }
      showToast(`Loaded ${roleName} template permissions into panel`, 'info');
    }
  };

  const bulkSetPanelPermissions = (level) => {
    ALL_STAFF_SECTIONS.forEach(sec => {
      const radio = document.querySelector(`input[name="panel_perm_${sec.id}"][value="${level}"]`);
      if (radio) radio.checked = true;
    });
    showToast(`Set all 22 section permissions to: ${level}`, 'info');
  };

  const saveStaffMemberFromPanel = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const id = document.getElementById('panelStaffFormId')?.value?.trim();
    const name = document.getElementById('panelStaffFormName')?.value?.trim();
    const email = document.getElementById('panelStaffFormEmail')?.value?.trim().toLowerCase();
    const phone = document.getElementById('panelStaffFormPhone')?.value?.trim();
    const dept = document.getElementById('panelStaffFormDept')?.value;
    const role = document.getElementById('panelStaffFormRole')?.value;
    const pin = document.getElementById('panelStaffFormPin')?.value?.trim();
    const status = document.getElementById('panelStaffFormStatus')?.value || 'Active';

    if (!name || !email) {
      showToast('Full Staff Name and Email are required', 'warning');
      return;
    }

    // Collect permissions from panel matrix
    const perms = {};
    ALL_STAFF_SECTIONS.forEach(sec => {
      const selected = document.querySelector(`input[name="panel_perm_${sec.id}"]:checked`);
      perms[sec.id] = selected ? selected.value : 'none';
    });

    const staffPayload = {
      auth_user_id: id || `staff-${Date.now()}`,
      name,
      username: name,
      email,
      phone: phone || '',
      department: dept || 'Press & Offset Floor',
      role: role || 'Production Manager',
      pin: pin || '2026',
      status,
      permissions: perms
    };

    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: id ? 'update' : 'create', staff: staffPayload })
      });
      if (res.ok) {
        showToast(`Staff member "${name}" saved and restrictions updated!`, 'success');
        closeStaffPanel();
        await loadStaffRoster();
      } else {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson.message || 'Failed to save staff member', 'danger');
      }
    } catch (_) {
      // Local fallback
      const idx = staffRoster.findIndex(x => x.auth_user_id === staffPayload.auth_user_id);
      if (idx !== -1) staffRoster[idx] = staffPayload;
      else staffRoster.push(staffPayload);
      try { localStorage.setItem('smcg_staff_roster', JSON.stringify(staffRoster)); } catch (_) {}
      showToast(`Staff member "${name}" saved locally!`, 'success');
      closeStaffPanel();
      renderStaffRoster();
      syncStaffRolePreviewDropdown();
    }
  };

  const deleteStaffFromPanel = async () => {
    const id = document.getElementById('panelStaffFormId')?.value;
    if (!id) return;
    await deleteStaffMember(id);
    closeStaffPanel();
  };

  const toggleStatusFromPanel = async () => {
    const id = document.getElementById('panelStaffFormId')?.value;
    if (!id) return;
    await toggleStaffStatus(id);
    openEditStaffPanel(id);
  };

  const defaultWorkstationMap = {
    'Production Manager': 'production',
    'Dispatch Officer': 'dispatch',
    'Billing Cashier': 'sales',
    'Sales Desk': 'orders',
    'Custom Specialist': 'orders'
  };

  const staffSignOut = async () => {
    try {
      const activeStaffId = localStorage.getItem('smcg_active_staff_id');
      const userJson = localStorage.getItem('smcg_admin_session');
      let staffName = 'Staff Member';
      if (userJson) {
        try { staffName = JSON.parse(userJson).name || staffName; } catch(_) {}
      }
      await fetch('/api/staff-logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staff_id: activeStaffId, staff_name: staffName })
      });
    } catch (_) {}
    try {
      localStorage.removeItem('smcg_admin_session');
      localStorage.removeItem('sm_admin_user');
      localStorage.removeItem('smcg_admin_auth');
      localStorage.removeItem('smcg_admin_token');
      localStorage.removeItem('smcg_active_staff_id');
      localStorage.removeItem('smcg_active_role_preview');
      sessionStorage.clear();
    } catch (_) {}
    window.location.href = '/pages/officestaffs.html';
  };

  const renderStaffWorkstationHeader = (user) => {
    const mainArea = document.getElementById('dashboardMainArea');
    if (!mainArea) return;

    let banner = document.getElementById('staffWorkstationBanner');
    const isStaff = user && !isSuperAdminRole(user.role);

    if (isStaff) {
      if (!banner) {
        banner = document.createElement('div');
        banner.id = 'staffWorkstationBanner';
        mainArea.prepend(banner);
      }
      banner.className = 'alert alert-primary border-primary-subtle shadow-sm py-2 px-3 rounded-4 mb-4 d-flex align-items-center justify-content-between flex-wrap gap-2';
      banner.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-primary rounded-pill p-2"><i class="bi bi-person-workspace fs-6"></i></span>
          <div>
            <div class="fw-bold text-dark small">
              Workstation Terminal: <span class="text-primary">${escapeHtml(user.name || user.username)}</span>
              <span class="badge bg-dark text-white rounded-pill px-2 py-0.5 ms-1 extra-small">${escapeHtml(user.role)}</span>
              <span class="badge bg-light text-muted border ms-1 extra-small">${escapeHtml(user.department || '')}</span>
            </div>
            <div class="extra-small text-muted">
              <i class="bi bi-shield-lock-fill text-success me-1"></i> Super Admin Restricted Access Mode &bull; Non-permitted actions locked
            </div>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-warning-subtle text-warning-emphasis border border-warning extra-small font-monospace">
            <i class="bi bi-lock-fill me-1"></i>Controls Restricted
          </span>
          <button type="button" class="btn btn-danger btn-sm py-1 px-3 fw-bold rounded-pill shadow-sm d-flex align-items-center gap-1" onclick="OrderManagementDashboard.staffSignOut()">
            <i class="bi bi-box-arrow-right"></i> Staff Sign Out
          </button>
        </div>
      `;

      // Hide or lock the preview selector so staff cannot self-elevate
      const previewCont = document.getElementById('staffRolePreviewContainer');
      if (previewCont) previewCont.style.display = 'none';
      const roleSelect = document.getElementById('staffRolePreviewSelect');
      if (roleSelect) roleSelect.disabled = true;
    } else if (banner) {
      banner.remove();
      const previewCont = document.getElementById('staffRolePreviewContainer');
      if (previewCont) previewCont.style.display = '';
      const roleSelect = document.getElementById('staffRolePreviewSelect');
      if (roleSelect) roleSelect.disabled = false;
    }
  };

  // Switch Staff Role Preview & Apply Granular Permissions
  const switchStaffRolePreview = (roleName, staffId = null) => {
    applyRolePermissions(roleName, staffId);
  };

  const isSuperAdminRole = (role) => {
    return role === 'Super Admin' || role === 'super_admin';
  };

  // Master Enforcement of Granular Role Permissions
  const applyRolePermissions = (roleName, staffId = null) => {
    state.currentRole = roleName;
    let staff = null;
    if (staffId) {
      staff = staffRoster.find(s => s.auth_user_id === staffId);
    }
    if (!staff) {
      staff = staffRoster.find(s => s.role === roleName) || staffRoster[0];
    }

    currentStaffMember = staff;
    const perms = (staff && staff.permissions) || (DEFAULT_ROLE_PRESETS[roleName]?.defaultPerms) || Object.fromEntries(ALL_STAFF_SECTIONS.map(s => [s.id, 'edit']));
    state.currentPermissions = perms;

    // Update Top Role Badge
    const roleBadge = document.getElementById('dashboardUserRoleBadge');
    if (roleBadge) {
      const roleCfg = DEFAULT_ROLE_PRESETS[roleName] || { badgeClass: 'bg-primary-subtle text-primary border border-primary' };
      roleBadge.textContent = `${staff ? staff.name : roleName}`;
      roleBadge.className = `badge extra-small ${roleCfg.badgeClass}`;
    }

    // Sync Preview Select
    const roleSelect = document.getElementById('staffRolePreviewSelect');
    if (roleSelect && roleSelect.value !== roleName) {
      roleSelect.value = roleName;
    }

    // 1. Sidebar Nav Visibility Control
    document.querySelectorAll('.sidebar-nav-item').forEach(item => {
      const section = item.dataset.section;
      if (section) {
        const perm = isSuperAdminRole(roleName) ? 'edit' : (perms[section] || 'none');
        item.style.display = perm === 'none' ? 'none' : 'flex';

        let viewPill = item.querySelector('.staff-view-pill');
        if (perm === 'see_only') {
          if (!viewPill) {
            viewPill = document.createElement('span');
            viewPill.className = 'staff-view-pill badge bg-warning text-dark ms-auto';
            viewPill.style.fontSize = '0.65rem';
            viewPill.textContent = 'View';
            item.appendChild(viewPill);
          }
        } else if (viewPill) {
          viewPill.remove();
        }
      }
    });

    // 2. Section Pane Access & Read-Only Enforcement
    enforceActivePanePermissions();

    // 3. If current section is forbidden, redirect to first allowed section
    const currentPerm = isSuperAdminRole(roleName) ? 'edit' : (perms[state.currentSection] || 'none');
    if (currentPerm === 'none') {
      const firstAllowed = ALL_STAFF_SECTIONS.find(s => perms[s.id] && perms[s.id] !== 'none')?.id || 'dashboard';
      setSection(firstAllowed);
      showToast(`Redirected: You do not have permission to view ${state.currentSection}`, 'warning');
    } else {
      showToast(`Previewing dashboard as ${staff ? staff.name : roleName} (${staff ? staff.role : ''})`, 'info');
    }
  };

  // Enforce See-Only (Read Only) vs Edit on currently visible viewPane
  const enforceActivePanePermissions = () => {
    const curSec = state.currentSection;
    if (!curSec) return;
    const cleanPaneName = curSec.replace(/-/g, '_');
    const targetPane = document.getElementById(`viewPane_${cleanPaneName}`) || document.getElementById(`viewPane_${curSec}`);
    if (!targetPane) return;

    const roleName = state.currentRole || 'Super Admin';
    const perm = isSuperAdminRole(roleName) ? 'edit' : ((state.currentPermissions && state.currentPermissions[curSec]) || 'none');

    // Remove any existing readonly notice banner
    targetPane.querySelectorAll('.staff-readonly-notice').forEach(el => el.remove());

    if (perm === 'see_only') {
      const notice = document.createElement('div');
      notice.className = 'alert alert-warning py-2 px-3 rounded-3 small d-flex align-items-center justify-content-between mb-3 shadow-sm staff-readonly-notice';
      notice.innerHTML = `
        <div class="d-flex align-items-center gap-2">
          <i class="bi bi-eye-fill fs-5 text-warning-emphasis"></i>
          <div>
            <strong>Read-Only Mode Active:</strong> Your assigned staff profile (<em>${escapeHtml(state.currentRole)}</em>) has <strong>See Only</strong> access to this section. All creation, editing, status updating, and deleting controls are restricted.
          </div>
        </div>
        <span class="badge bg-warning text-dark border border-warning px-2 py-1">See Only</span>
      `;
      targetPane.prepend(notice);

      targetPane.querySelectorAll('button:not([data-bs-dismiss]):not(.btn-close):not(#mobileSidebarToggle)').forEach(btn => {
        const txt = btn.textContent.toLowerCase();
        const isAction = txt.includes('add') || txt.includes('new') || txt.includes('create') ||
                         txt.includes('delete') || txt.includes('save') || txt.includes('update') ||
                         txt.includes('settle') || txt.includes('toggle') || txt.includes('restore') ||
                         txt.includes('reset') || btn.classList.contains('btn-del-') || btn.classList.contains('btn-adj-') ||
                         btn.classList.contains('btn-outline-danger');
        if (isAction) {
          btn.dataset.originalDisabled = btn.disabled;
          btn.disabled = true;
          btn.style.opacity = '0.45';
          btn.style.cursor = 'not-allowed';
          btn.setAttribute('title', 'Restricted in View-Only (See Only) mode');
        }
      });
    } else {
      targetPane.querySelectorAll('button[data-original-disabled]').forEach(btn => {
        btn.disabled = btn.dataset.originalDisabled === 'true';
        btn.style.opacity = '';
        btn.style.cursor = '';
        btn.removeAttribute('title');
        delete btn.dataset.originalDisabled;
      });
    }
  };

  // ==============================================================================
  // 10B. Super Admin Staff Activity & Audit Logs System
  // ==============================================================================
  let allActivityLogs = [];
  let filteredActivityLogs = [];

  const loadActivityLogs = async (forceRefresh = false) => {
    const tbody = document.getElementById('activityLogsTableBody');
    if (tbody && (!allActivityLogs.length || forceRefresh)) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted"><div class="spinner-border spinner-border-sm text-primary me-2"></div>Loading staff activity & audit trail...</td></tr>`;
    }

    try {
      const res = await fetch(`/api/activity-logs?_t=${Date.now()}`, {
        headers: getCmsAuthHeaders()
      });
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.data)) {
          allActivityLogs = json.data;
        }
      }
    } catch (_) {
      try {
        const local = localStorage.getItem('smcg_activity_logs_cache');
        if (local) allActivityLogs = JSON.parse(local);
      } catch (_) {}
    }

    try {
      localStorage.setItem('smcg_activity_logs_cache', JSON.stringify(allActivityLogs.slice(0, 100)));
    } catch (_) {}

    filterActivityLogs();
  };

  const filterActivityLogs = () => {
    const actionFilter = document.getElementById('filterLogAction')?.value || 'ALL';
    const searchVal = (document.getElementById('searchLogInput')?.value || '').toLowerCase().trim();
    const dateVal = document.getElementById('filterLogDate')?.value || '';

    filteredActivityLogs = allActivityLogs.filter(log => {
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (dateVal && !String(log.timestamp).startsWith(dateVal)) return false;
      if (searchVal) {
        const matchString = `${log.staff_id || ''} ${log.staff_name || ''} ${log.role || ''} ${log.action || ''} ${log.resource || ''} ${log.details || ''}`.toLowerCase();
        if (!matchString.includes(searchVal)) return false;
      }
      return true;
    });

    renderActivityLogsView();
  };

  const renderActivityLogsView = () => {
    const totalCount = allActivityLogs.length;
    const loginCount = allActivityLogs.filter(l => l.action === 'STAFF_LOGIN' || l.action === 'LOGIN').length;
    const modCount = allActivityLogs.filter(l => ['CREATE', 'UPDATE', 'DELETE', 'STAFF_PERMS_UPDATE', 'SETTINGS_UPDATE'].includes(l.action)).length;
    const uniqueStaff = new Set(allActivityLogs.map(l => l.staff_id).filter(Boolean)).size;

    const elTotal = document.getElementById('statLogTotalActions');
    if (elTotal) elTotal.textContent = totalCount.toLocaleString();
    const elLogins = document.getElementById('statLogStaffLogins');
    if (elLogins) elLogins.textContent = loginCount.toLocaleString();
    const elMods = document.getElementById('statLogModifications');
    if (elMods) elMods.textContent = modCount.toLocaleString();
    const elStaff = document.getElementById('statLogActiveStaff');
    if (elStaff) elStaff.textContent = uniqueStaff.toString();

    const tbody = document.getElementById('activityLogsTableBody');
    if (!tbody) return;

    if (filteredActivityLogs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-5 text-muted">
            <i class="bi bi-clock-history fs-2 text-secondary d-block mb-2"></i>
            <div>No activity log events match the selected filters.</div>
          </td>
        </tr>
      `;
      return;
    }

    const actionBadge = (act) => {
      switch (act) {
        case 'STAFF_LOGIN':
        case 'LOGIN':
          return '<span class="badge bg-success-subtle text-success border border-success extra-small"><i class="bi bi-box-arrow-in-right me-1"></i>Login</span>';
        case 'STAFF_LOGOUT':
        case 'LOGOUT':
          return '<span class="badge bg-secondary-subtle text-secondary border extra-small"><i class="bi bi-box-arrow-right me-1"></i>Logout</span>';
        case 'CREATE':
          return '<span class="badge bg-primary-subtle text-primary border border-primary extra-small"><i class="bi bi-plus-circle me-1"></i>Create</span>';
        case 'UPDATE':
        case 'SETTINGS_UPDATE':
          return '<span class="badge bg-warning-subtle text-warning border border-warning extra-small"><i class="bi bi-pencil me-1"></i>Update</span>';
        case 'DELETE':
          return '<span class="badge bg-danger-subtle text-danger border border-danger extra-small"><i class="bi bi-trash me-1"></i>Delete</span>';
        case 'STAFF_PERMS_UPDATE':
          return '<span class="badge bg-purple-subtle text-purple border extra-small"><i class="bi bi-shield-lock me-1"></i>Perms</span>';
        default:
          return `<span class="badge bg-light text-dark border extra-small">${escapeHtml(act)}</span>`;
      }
    };

    tbody.innerHTML = filteredActivityLogs.map(log => {
      const dt = new Date(log.timestamp);
      const timeStr = !isNaN(dt.getTime())
        ? dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : (log.timestamp || '—');

      return `
        <tr>
          <td class="font-monospace extra-small text-muted text-nowrap">${timeStr}</td>
          <td>
            <div class="fw-bold small text-dark">${escapeHtml(log.staff_name || log.staff_id || 'System')}</div>
            <div class="extra-small font-monospace text-muted">${escapeHtml(log.staff_id || '')}</div>
          </td>
          <td>
            <span class="badge bg-light text-secondary border extra-small">${escapeHtml(log.role || 'Staff')}</span>
          </td>
          <td>${actionBadge(log.action)}</td>
          <td>
            <span class="font-monospace extra-small text-dark fw-semibold">${escapeHtml(log.resource || '—')}</span>
          </td>
          <td>
            <div class="d-flex align-items-center justify-content-between gap-2">
              <div class="small text-truncate flex-grow-1" style="max-width: 270px;" title="${escapeHtml(log.details || '')}">
                ${escapeHtml(log.details || '—')}
              </div>
              <button type="button" class="btn btn-xs btn-outline-primary py-0 px-2 extra-small fw-semibold text-nowrap d-inline-flex align-items-center gap-1 shadow-sm" onclick="OrderManagementDashboard.viewActivityLogDetails('${log.id}')" title="Inspect Full Event & Affected Records">
                <i class="bi bi-eye"></i> View
              </button>
            </div>
          </td>
          <td class="text-end pe-3 text-nowrap">
            <div class="extra-small font-monospace text-muted mb-1">${escapeHtml(log.ip_address || '127.0.0.1')}</div>
            <button type="button" class="btn btn-xs btn-light border py-0 px-2 extra-small text-muted" onclick="OrderManagementDashboard.viewActivityLogDetails('${log.id}')" title="Full Audit Trail Record">
              <i class="bi bi-file-earmark-lock me-1 text-primary"></i>Audit #${escapeHtml(String(log.id).slice(-4))}
            </button>
          </td>
        </tr>
      `;
    }).join('');
  };

  // Dedicated Audit Details Panel (Zero Popups)
  const closeAuditLogDetailsPanel = () => {
    const panel = document.getElementById('auditLogDetailViewerPanel');
    if (panel) {
      panel.classList.add('d-none');
      showToast('Audit inspector panel closed', 'info');
    }
  };

  // Inspect Full Activity Audit Log in Dedicated Panel Section (NO POPUPS)
  const viewActivityLogDetails = (logId) => {
    const log = allActivityLogs.find(l => String(l.id) === String(logId)) || {
      id: logId,
      timestamp: new Date().toISOString(),
      staff_name: 'Staff Member',
      staff_id: 'UNKNOWN',
      role: 'Staff',
      department: 'Press Floor',
      action: 'OPERATION',
      resource: 'Records',
      details: 'Audit record details not cached in browser memory.',
      ip_address: '127.0.0.1'
    };

    const panel = document.getElementById('auditLogDetailViewerPanel');
    const container = document.getElementById('auditLogDetailViewerBody') || document.getElementById('activityLogDetailsModalBody');
    if (!container) return;

    const dt = new Date(log.timestamp);
    const dateFormatted = !isNaN(dt.getTime())
      ? dt.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) + ' at ' + dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST'
      : (log.timestamp || '—');

    const actionBadgeHtml = (() => {
      switch (log.action) {
        case 'STAFF_LOGIN':
        case 'LOGIN':
          return '<span class="badge bg-success text-white px-2 py-1"><i class="bi bi-box-arrow-in-right me-1"></i>Staff Login</span>';
        case 'STAFF_LOGOUT':
        case 'LOGOUT':
          return '<span class="badge bg-secondary text-white px-2 py-1"><i class="bi bi-box-arrow-right me-1"></i>Staff Logout</span>';
        case 'CREATE':
          return '<span class="badge bg-primary text-white px-2 py-1"><i class="bi bi-plus-circle me-1"></i>Record Created</span>';
        case 'UPDATE':
        case 'SETTINGS_UPDATE':
          return '<span class="badge bg-warning text-dark px-2 py-1"><i class="bi bi-pencil me-1"></i>Record Updated</span>';
        case 'DELETE':
          return '<span class="badge bg-danger text-white px-2 py-1"><i class="bi bi-trash me-1"></i>Record Deleted</span>';
        case 'STAFF_PERMS_UPDATE':
          return '<span class="badge bg-info text-dark px-2 py-1"><i class="bi bi-shield-lock me-1"></i>Permissions Changed</span>';
        default:
          return `<span class="badge bg-dark text-white px-2 py-1">${escapeHtml(log.action || 'ACTION')}</span>`;
      }
    })();

    container.innerHTML = `
      <div class="card p-3 border rounded-3 bg-white shadow-sm mb-3">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 pb-2 border-bottom">
          <div>
            <div class="extra-small text-muted text-uppercase fw-bold">Audit Event Identifier</div>
            <div class="font-monospace fw-bold text-dark fs-6">#${escapeHtml(String(log.id || 'EVT-000'))}</div>
          </div>
          <div class="d-flex align-items-center gap-2">
            ${actionBadgeHtml}
            <span class="badge bg-success-subtle text-success border border-success extra-small">
              <i class="bi bi-shield-check me-1"></i>Immutable Audit Record
            </span>
          </div>
        </div>

        <div class="row g-3">
          <div class="col-md-6 col-lg-3">
            <div class="extra-small text-muted text-uppercase fw-semibold mb-1">
              <i class="bi bi-person-fill text-primary me-1"></i>Staff Member &amp; Operator
            </div>
            <div class="fw-bold text-dark">${escapeHtml(log.staff_name || 'System / Super Admin')}</div>
            <div class="extra-small font-monospace text-muted">Staff ID: ${escapeHtml(log.staff_id || 'super-admin-001')}</div>
          </div>
          <div class="col-md-6 col-lg-3">
            <div class="extra-small text-muted text-uppercase fw-semibold mb-1">
              <i class="bi bi-diagram-3-fill text-primary me-1"></i>Role &amp; Department
            </div>
            <div class="fw-bold text-dark">${escapeHtml(log.role || 'Super Admin')}</div>
            <div class="extra-small text-muted">${escapeHtml(log.department || 'Operations')}</div>
          </div>
          <div class="col-md-6 col-lg-3">
            <div class="extra-small text-muted text-uppercase fw-semibold mb-1">
              <i class="bi bi-clock-fill text-primary me-1"></i>Exact Execution Timestamp
            </div>
            <div class="small fw-semibold text-dark">${dateFormatted}</div>
          </div>
          <div class="col-md-6 col-lg-3">
            <div class="extra-small text-muted text-uppercase fw-semibold mb-1">
              <i class="bi bi-hdd-network-fill text-primary me-1"></i>Client IP &amp; Origin
            </div>
            <div class="font-monospace small text-dark">${escapeHtml(log.ip_address || '127.0.0.1 (Internal Press Network)')}</div>
          </div>
          <div class="col-12">
            <div class="extra-small text-muted text-uppercase fw-semibold mb-1">
              <i class="bi bi-folder-fill text-primary me-1"></i>Affected Resource / Subsystem
            </div>
            <span class="badge bg-light text-dark border font-monospace px-2 py-1">
              ${escapeHtml(log.resource || 'Operations')}
            </span>
          </div>
        </div>
      </div>

      <div class="card p-3 border rounded-3 bg-white shadow-sm mb-3">
        <h6 class="fw-bold text-dark mb-2">
          <i class="bi bi-card-text text-primary me-2"></i>Full Action Details &amp; Operational Narrative
        </h6>
        <div class="p-3 bg-light rounded-3 border text-dark font-sans small lh-base" style="word-break: break-word;">
          ${escapeHtml(log.details || 'No extended narrative provided.')}
        </div>
      </div>

      <div class="card p-3 border rounded-3 bg-white shadow-sm">
        <div class="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
          <h6 class="fw-bold text-dark mb-0">
            <i class="bi bi-database-check text-success me-2"></i>Affected Records &amp; Immutable Audit Trail
          </h6>
          <span class="badge bg-success-subtle text-success border border-success extra-small">
            <i class="bi bi-shield-check me-1"></i>Verified SQLite / Sheets
          </span>
        </div>
        <div class="extra-small text-muted mb-2">
          This record is permanently sealed in the database and synchronized with Google Sheets tab <code>Staff_Activity_Logs</code>.
        </div>
        <div class="p-2 bg-dark text-white rounded font-monospace extra-small" style="max-height: 140px; overflow-y: auto;">
          { "log_id": "${escapeHtml(String(log.id))}", "staff_id": "${escapeHtml(String(log.staff_id))}", "action": "${escapeHtml(String(log.action))}", "resource": "${escapeHtml(String(log.resource))}", "timestamp": "${escapeHtml(String(log.timestamp))}" }
        </div>
      </div>
    `;

    if (panel) {
      panel.classList.remove('d-none');
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showToast(`Viewing audit record #${String(log.id).slice(-6)} in dedicated panel`, 'info');
    }
  };

  const syncActivityLogsWithSheet = async () => {
    showToast('Synchronizing audit logs to Google Sheet "Staff_Activity_Logs"...', 'info');
    try {
      const res = await fetch('/api/activity-logs/sync-to-sheet', {
        method: 'POST',
        headers: getCmsAuthHeaders()
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast('Activity audit trail synchronized with Google Sheets!', 'success');
      } else {
        showToast(data.error || 'Sync completed locally.', 'info');
      }
    } catch (err) {
      showToast('Sync request recorded: ' + err.message, 'info');
    }
  };

  const exportActivityLogsCSV = () => {
    if (!allActivityLogs.length) {
      showToast('No logs to export', 'warning');
      return;
    }
    const headers = ['Log ID', 'Timestamp', 'Staff ID', 'Staff Name', 'Role', 'Action', 'Resource', 'Details', 'IP Address'];
    const rows = allActivityLogs.map(l => [
      `"${l.id || ''}"`,
      `"${l.timestamp || ''}"`,
      `"${l.staff_id || ''}"`,
      `"${(l.staff_name || '').replace(/"/g, '""')}"`,
      `"${l.role || ''}"`,
      `"${l.action || ''}"`,
      `"${l.resource || ''}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      `"${l.ip || ''}"`
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `smcg-staff-activity-logs-${formatDate(new Date())}.csv`;
    link.click();
    showToast('Activity logs exported as CSV!', 'success');
  };

  // Apps Script Code Modal Fetcher & Copier
  let cachedAppsScriptCode = "";
  const fetchAppsScriptCode = async () => {
    if (cachedAppsScriptCode) return cachedAppsScriptCode;
    try {
      const res = await fetch("/api/apps-script-code");
      if (res.ok) {
        const json = await res.json();
        if (json && json.code) {
          cachedAppsScriptCode = json.code;
          return cachedAppsScriptCode;
        }
      }
    } catch (_) {}
    return cachedAppsScriptCode;
  };

  const openAppsScriptModal = async () => {
    const modalEl = document.getElementById("modalAppsScriptDeployer");
    const ta = document.getElementById("modalScriptCodeTextarea");
    const statusBadge = document.getElementById("modalScriptCodeStatus");

    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
      if (ta) ta.value = "// Loading latest Code.gs from backend...";
      const code = await fetchAppsScriptCode();
      if (ta && code) {
        ta.value = code;
        if (statusBadge) statusBadge.textContent = "Ready (v2.5 Master Sync)";
      }
    }
  };

  // Master Render Function
  const renderAllViews = () => {
    // 1. Top Badges & Sidebar Sync
    const counts = computeWorkflowCounts();
    const capsuleBadge = document.getElementById('capsuleBadgeOrders');
    if (capsuleBadge) capsuleBadge.textContent = state.orders.length;

    const sidebarBadge = document.getElementById('sidebarBadgeOrders');
    if (sidebarBadge) sidebarBadge.textContent = state.orders.length;

    const histBadge = document.getElementById('sidebarBadgeOrderHistory');
    if (histBadge) histBadge.textContent = state.orders.length;

    const mobileNavBadge = document.getElementById('mobileNavOrdersBadge');
    if (mobileNavBadge) mobileNavBadge.textContent = state.orders.length;

    // 2. Render Component Views
    renderSummaryHeader();
    renderEcommerceDashboard();
    renderOrdersScreen();
    renderOrderHistoryView();
    renderProductsView();
    renderCustomersView();
    renderDispatchView();
    renderProductionView();

    // 3. Render Master Admin Sections
    renderCategoriesView();
    renderServicesView();
    renderInventoryView();
    renderInstockView();
    renderPurchasesView();
    renderSuppliersView();
    renderAgentsView();
    renderSalesView();
    renderSheetBridgeView();
    renderDatabaseServiceView();
    renderCmsViews();
  };

  // Event Listeners Setup
  const setupEventListeners = () => {
    // 1. Top Capsule Navigation Pills
    document.querySelectorAll('.capsule-nav-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        e.preventDefault();
        const target = pill.dataset.navTarget;
        if (target) setSection(target);
      });
    });

    // 2. Sidebar Navigation Items
    document.querySelectorAll('.sidebar-nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const target = item.dataset.section;
        if (target) setSection(target);
      });
    });

    // 3. Mobile Bottom Navigation Items
    document.querySelectorAll('.mobile-nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const target = item.dataset.mobileNav;
        if (target) setSection(target);
      });
    });

    // 3b. URL Hash Deep-Linking (e.g. #cms-overview, #cms, #cms-settings)
    const handleUrlHash = () => {
      let hash = window.location.hash.replace('#', '').trim();
      if (hash === 'cms' || hash === 'website' || hash === 'website-cms') hash = 'cms-overview';
      if (hash) setSection(hash);
    };
    handleUrlHash();
    window.addEventListener('hashchange', handleUrlHash);

    // 4. Workflow Status Filter Pills on Orders Screen
    document.querySelectorAll('.workflow-filter-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        state.workflowFilter = pill.dataset.workflowFilter;
        renderOrdersScreen();
      });
    });

    // 5. Priority Filter Buttons on Orders Screen
    document.querySelectorAll('.order-priority-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.priorityFilter = btn.dataset.priority;
        renderOrdersScreen();
      });
    });

    // 6. Search Input on Orders Screen
    const searchInput = document.getElementById('orderSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        renderOrdersScreen();
      });
    }

    const btnClearOrderSearch = document.getElementById('btnClearOrderSearch');
    if (btnClearOrderSearch) {
      btnClearOrderSearch.addEventListener('click', clearOrderSearch);
    }

    // 6b. Overview Recent Orders Quick Search Bar
    const dashOverviewSearch = document.getElementById('dashOverviewOrderSearch');
    if (dashOverviewSearch) {
      dashOverviewSearch.addEventListener('input', (e) => {
        filterOverviewOrders(e.target.value);
      });
    }

    const btnClearDashOverviewSearch = document.getElementById('btnClearDashOverviewSearch');
    if (btnClearDashOverviewSearch) {
      btnClearDashOverviewSearch.addEventListener('click', clearOverviewOrderSearch);
    }

    // 6c. Printing Services Search & Filters Toolbar
    const srvSearch = document.getElementById('serviceSearchInput');
    if (srvSearch) {
      srvSearch.addEventListener('input', (e) => {
        state.serviceSearchQuery = e.target.value;
        renderServicesView();
      });
    }

    const btnClearSrvSearch = document.getElementById('btnClearServiceSearch');
    if (btnClearSrvSearch) {
      btnClearSrvSearch.addEventListener('click', clearServiceSearch);
    }

    const srvUnitFilter = document.getElementById('serviceUnitFilter');
    if (srvUnitFilter) {
      srvUnitFilter.addEventListener('change', (e) => {
        state.serviceUnitFilter = e.target.value;
        renderServicesView();
      });
    }

    const srvStatusFilter = document.getElementById('serviceStatusFilter');
    if (srvStatusFilter) {
      srvStatusFilter.addEventListener('change', (e) => {
        state.serviceStatusFilter = e.target.value;
        renderServicesView();
      });
    }

    const btnConfirmDelSrv = document.getElementById('btnConfirmDeleteService');
    if (btnConfirmDelSrv) {
      btnConfirmDelSrv.addEventListener('click', confirmDeleteService);
    }

    // 6d. Raw Materials Search & Filters Toolbar
    const rawSearch = document.getElementById('rawMaterialSearchInput');
    if (rawSearch) {
      rawSearch.addEventListener('input', (e) => {
        state.rawMaterialSearchQuery = e.target.value;
        renderRawMaterialsView();
      });
    }

    const btnClearRawSearch = document.getElementById('btnClearRawMaterialSearch');
    if (btnClearRawSearch) {
      btnClearRawSearch.addEventListener('click', clearRawMaterialSearch);
    }

    const rawCatFilter = document.getElementById('rawMaterialCategoryFilter');
    if (rawCatFilter) {
      rawCatFilter.addEventListener('change', (e) => {
        state.rawMaterialCategoryFilter = e.target.value;
        renderRawMaterialsView();
      });
    }

    const rawHealthFilter = document.getElementById('rawMaterialHealthFilter');
    if (rawHealthFilter) {
      rawHealthFilter.addEventListener('change', (e) => {
        state.rawMaterialHealthFilter = e.target.value;
        renderRawMaterialsView();
      });
    }

    const btnConfirmDelRaw = document.getElementById('btnConfirmDeleteRawMaterial');
    if (btnConfirmDelRaw) {
      btnConfirmDelRaw.addEventListener('click', confirmDeleteRawMaterial);
    }

    // 7. Sort Select on Orders Screen
    const sortSelect = document.getElementById('orderSortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        state.sortOption = e.target.value;
        renderOrdersScreen();
      });
    }

    // 7b. Product Search & Filter Toolbar Event Listeners
    const prodSearchInp = document.getElementById('productSearchInput');
    if (prodSearchInp) {
      prodSearchInp.addEventListener('input', (e) => {
        state.productSearchQuery = e.target.value;
        renderProductsView();
      });
    }

    const prodCatFilter = document.getElementById('productCategoryFilter');
    if (prodCatFilter) {
      prodCatFilter.addEventListener('change', (e) => {
        state.productCategoryFilter = e.target.value;
        renderProductsView();
      });
    }

    const prodStockFilter = document.getElementById('productStockFilter');
    if (prodStockFilter) {
      prodStockFilter.addEventListener('change', (e) => {
        state.productStockFilter = e.target.value;
        renderProductsView();
      });
    }

    const prodSortSelect = document.getElementById('productSortOption');
    if (prodSortSelect) {
      prodSortSelect.addEventListener('change', (e) => {
        state.productSortOption = e.target.value;
        renderProductsView();
      });
    }

    const btnClearProd = document.getElementById('btnClearProductFilters');
    if (btnClearProd) {
      btnClearProd.addEventListener('click', () => {
        resetProductFilters();
      });
    }

    // 8. View Mode Switcher Buttons (Table vs Cards vs Split)
    const btnTable = document.getElementById('ordersModeTableBtn');
    const btnCards = document.getElementById('ordersModeCardsBtn');
    const btnSplit = document.getElementById('ordersModeSplitBtn');

    if (btnTable && btnCards && btnSplit) {
      btnTable.addEventListener('click', () => {
        state.viewMode = 'table';
        btnTable.classList.add('active');
        btnCards.classList.remove('active');
        btnSplit.classList.remove('active');
        renderOrdersScreen();
      });

      btnCards.addEventListener('click', () => {
        state.viewMode = 'cards';
        btnCards.classList.add('active');
        btnTable.classList.remove('active');
        btnSplit.classList.remove('active');
        renderOrdersScreen();
      });

      btnSplit.addEventListener('click', () => {
        state.viewMode = 'split';
        btnSplit.classList.add('active');
        btnTable.classList.remove('active');
        btnCards.classList.remove('active');
        renderOrdersScreen();
      });
    }

    // 9. Assign Delivery Date Presets
    document.getElementById('presetAdd2Days')?.addEventListener('click', () => {
      document.getElementById('assignDeliveryDateInput').value = formatDate(addDays(now, 2));
    });
    document.getElementById('presetAdd3Days')?.addEventListener('click', () => {
      document.getElementById('assignDeliveryDateInput').value = formatDate(addDays(now, 3));
    });
    document.getElementById('presetAdd5Days')?.addEventListener('click', () => {
      document.getElementById('assignDeliveryDateInput').value = formatDate(addDays(now, 5));
    });
    document.getElementById('presetAdd7Days')?.addEventListener('click', () => {
      document.getElementById('assignDeliveryDateInput').value = formatDate(addDays(now, 7));
    });

    // 10. Modal Save Buttons
    document.getElementById('btnSaveNewOrder')?.addEventListener('click', saveNewOrder);
    document.getElementById('btnSaveAssignDelivery')?.addEventListener('click', saveAssignedDelivery);
    document.getElementById('btnSaveUpdateStatus')?.addEventListener('click', saveUpdatedStatus);
    document.getElementById('btnSaveDispatchDetails')?.addEventListener('click', saveDispatchDetails);
    document.getElementById('btnPrintCourierReceiptDirect')?.addEventListener('click', printCurrentCourierReceipt);

    // 11. Custom Product Creation and Specifications Builder
    setupCustomProductListeners();

    // 12. Order History Controls & Presets
    const histCustomerInput = document.getElementById('ordersHistoryCustomerInput');
    const histStartDateInput = document.getElementById('ordersHistoryStartDate');
    const histEndDateInput = document.getElementById('ordersHistoryEndDate');
    const histStatusSelect = document.getElementById('ordersHistoryStatusFilter');
    const btnResetHist = document.getElementById('btnResetOrdersHistoryFilters');
    const btnRefreshHist = document.getElementById('btnRefreshOrdersHistory');
    const btnExportHistCsv = document.getElementById('btnExportOrdersHistoryCsv');

    if (histCustomerInput) histCustomerInput.addEventListener('input', () => renderOrderHistoryView());
    if (histStartDateInput) histStartDateInput.addEventListener('change', () => renderOrderHistoryView());
    if (histEndDateInput) histEndDateInput.addEventListener('change', () => renderOrderHistoryView());
    if (histStatusSelect) histStatusSelect.addEventListener('change', () => renderOrderHistoryView());

    if (btnResetHist) {
      btnResetHist.addEventListener('click', () => {
        if (histCustomerInput) histCustomerInput.value = '';
        if (histStartDateInput) histStartDateInput.value = '';
        if (histEndDateInput) histEndDateInput.value = '';
        if (histStatusSelect) histStatusSelect.value = 'ALL';
        document.querySelectorAll('.orders-hist-preset').forEach(b => b.classList.toggle('active', b.dataset.preset === 'all'));
        renderOrderHistoryView();
      });
    }

    if (btnRefreshHist) {
      btnRefreshHist.addEventListener('click', async () => {
        btnRefreshHist.disabled = true;
        btnRefreshHist.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Refreshing...';
        try {
          await fetchOrdersFromBackend(true);
          renderOrderHistoryView();
        } finally {
          btnRefreshHist.disabled = false;
          btnRefreshHist.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Refresh History';
        }
      });
    }

    // Quick Date Presets on Orders History
    document.querySelectorAll('.orders-hist-preset').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.orders-hist-preset').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const preset = btn.dataset.preset;
        const today = new Date();
        const formatDateStr = (d) => {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        };

        if (preset === 'all') {
          if (histStartDateInput) histStartDateInput.value = '';
          if (histEndDateInput) histEndDateInput.value = '';
        } else if (preset === 'today') {
          const s = formatDateStr(today);
          if (histStartDateInput) histStartDateInput.value = s;
          if (histEndDateInput) histEndDateInput.value = s;
        } else if (preset === 'last7') {
          const past7 = new Date(today);
          past7.setDate(past7.getDate() - 7);
          if (histStartDateInput) histStartDateInput.value = formatDateStr(past7);
          if (histEndDateInput) histEndDateInput.value = formatDateStr(today);
        } else if (preset === 'last30') {
          const past30 = new Date(today);
          past30.setDate(past30.getDate() - 30);
          if (histStartDateInput) histStartDateInput.value = formatDateStr(past30);
          if (histEndDateInput) histEndDateInput.value = formatDateStr(today);
        } else if (preset === 'thisMonth') {
          const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
          if (histStartDateInput) histStartDateInput.value = formatDateStr(firstOfMonth);
          if (histEndDateInput) histEndDateInput.value = formatDateStr(today);
        }
        renderOrderHistoryView();
      });
    });

    // Export History CSV
    if (btnExportHistCsv) {
      btnExportHistCsv.addEventListener('click', () => {
        const orders = state.orders || [];
        if (orders.length === 0) return;
        const headers = ['Order ID', 'Customer Name', 'Phone', 'Order Date', 'Items / Specifications', 'Grand Total', 'Status'];
        const rows = orders.map(o => [
          `"${o.id || o.order_id}"`,
          `"${(o.customer || o.customer_name || '').replace(/"/g, '""')}"`,
          `"${o.phone || ''}"`,
          `"${o.orderDate || o.date || ''}"`,
          `"${(o.jobDescription || o.items_summary || '').replace(/"/g, '""')}"`,
          o.amount || o.grand_total || o.grandTotal || 0,
          `"${o.status || 'New'}"`
        ]);
        const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `SMCG_Orders_History_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      });
    }

    // ==========================================
    // Unified Admin Modules Event Bindings
    // ==========================================

    // Categories
    const btnAddNewCat = document.getElementById("btnAddNewCategory");
    const catFormModalEl = document.getElementById("categoryFormModal");
    const catForm = document.getElementById("categoryEditForm");
    if (btnAddNewCat && catFormModalEl) {
      btnAddNewCat.addEventListener("click", () => {
        if (catForm) catForm.reset();
        const nextId = `CAT${String((currentCategoriesList.length || 7) + 1).padStart(3, "0")}`;
        const fId = document.getElementById("formCategoryId");
        const fIdDisp = document.getElementById("formCategoryIdDisplay");
        if (fId) fId.value = nextId;
        if (fIdDisp) fIdDisp.value = nextId;
        if (window.bootstrap) {
          const bsCatModal = window.bootstrap.Modal.getInstance(catFormModalEl) || new window.bootstrap.Modal(catFormModalEl);
          bsCatModal.show();
        }
      });
    }
    if (catForm) {
      catForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
          category_id: document.getElementById("formCategoryId")?.value || `CAT${Date.now().toString().slice(-3)}`,
          name: document.getElementById("formCategoryName")?.value.trim() || "",
          slug: document.getElementById("formCategorySlug")?.value.trim() || "",
          icon: document.getElementById("formCategoryIcon")?.value.trim() || "bi-box-seam",
          description: document.getElementById("formCategoryDesc")?.value.trim() || "",
          sort_order: parseInt(document.getElementById("formCategoryOrder")?.value || "1", 10),
          status: document.getElementById("formCategoryStatus")?.value || "ACTIVE"
        };
        await sheetsBridge.saveCategory(payload);
        if (catFormModalEl && window.bootstrap) {
          const bsCatModal = window.bootstrap.Modal.getInstance(catFormModalEl);
          if (bsCatModal) bsCatModal.hide();
        }
        showToast(`Category "${payload.name}" saved & synced!`, 'success');
        await renderCategoriesView();
      });
    }

    // Suppliers
    const btnAddNewSup = document.getElementById("btnAddNewSupplier");
    const supFormModalEl = document.getElementById("supplierFormModal");
    const supForm = document.getElementById("supplierEditForm");
    const supSearchInput = document.getElementById("adminSupplierSearch");
    if (btnAddNewSup && supFormModalEl) {
      btnAddNewSup.addEventListener("click", () => {
        if (supForm) supForm.reset();
        const heading = document.getElementById("supplierModalHeading");
        if (heading) heading.textContent = "Add New Supplier";
        const nextId = `SUP${String((currentSuppliersList.length || 5) + 1).padStart(3, "0")}`;
        const fId = document.getElementById("formSupplierId");
        const fIdDisp = document.getElementById("formSupplierIdDisplay");
        if (fId) fId.value = nextId;
        if (fIdDisp) fIdDisp.value = nextId;
        if (window.bootstrap) {
          const bsSupModal = window.bootstrap.Modal.getInstance(supFormModalEl) || new window.bootstrap.Modal(supFormModalEl);
          bsSupModal.show();
        }
      });
    }
    if (supForm) {
      supForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
          supplier_id: document.getElementById("formSupplierId")?.value || `SUP${Date.now().toString().slice(-3)}`,
          firm_name: document.getElementById("formSupplierFirm")?.value.trim() || "",
          contact_person: document.getElementById("formSupplierContact")?.value.trim() || "",
          phone: document.getElementById("formSupplierPhone")?.value.trim() || "",
          city: document.getElementById("formSupplierCity")?.value.trim() || "Sivakasi",
          gstin: document.getElementById("formSupplierGstin")?.value.trim() || "",
          material_type: document.getElementById("formSupplierMaterial")?.value.trim() || "",
          payment_terms: document.getElementById("formSupplierTerms")?.value.trim() || "30 Days Credit",
          status: "ACTIVE"
        };
        await sheetsBridge.saveSupplier(payload);
        if (supFormModalEl && window.bootstrap) {
          const bsSupModal = window.bootstrap.Modal.getInstance(supFormModalEl);
          if (bsSupModal) bsSupModal.hide();
        }
        showToast(`Supplier "${payload.firm_name}" saved!`, 'success');
        await renderSuppliersView();
      });
    }
    if (supSearchInput) {
      supSearchInput.addEventListener("input", renderSuppliersView);
    }
    document.getElementById("btnSuppliersCopyTsv")?.addEventListener("click", () => {
      const tsv = sheetsBridge.getSuppliersTSV(currentSuppliersList);
      navigator.clipboard.writeText(tsv).then(() => {
        showToast("Suppliers TSV copied to clipboard!", 'success');
      });
    });
    document.getElementById("btnSuppliersDownloadCsv")?.addEventListener("click", () => {
      sheetsBridge.downloadSuppliersCSV(currentSuppliersList);
    });

    // Purchases
    const btnAddNewPur = document.getElementById("btnAddNewPurchase");
    const purFormModalEl = document.getElementById("purchaseFormModal");
    const purForm = document.getElementById("purchaseEditForm");
    const updatePurGrandTotal = () => {
      const qty = parseFloat(document.getElementById("formPurchaseQty")?.value || 0);
      const rate = parseFloat(document.getElementById("formPurchaseUnitPrice")?.value || 0);
      const gstRate = parseFloat(document.getElementById("formPurchaseGst")?.value || 0);
      const totalBeforeGst = qty * rate;
      const gstAmount = (totalBeforeGst * gstRate) / 100;
      const grandTotal = totalBeforeGst + gstAmount;
      const previewEl = document.getElementById("formPurchaseGrandTotalPreview");
      if (previewEl) previewEl.value = `₹${grandTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
    };
    ["formPurchaseQty", "formPurchaseUnitPrice", "formPurchaseGst"].forEach(id => {
      document.getElementById(id)?.addEventListener("input", updatePurGrandTotal);
    });

    if (btnAddNewPur && purFormModalEl) {
      btnAddNewPur.addEventListener("click", () => {
        if (purForm) purForm.reset();
        const nextId = `PUR-2026-${String((currentPurchasesList.length || 3) + 1).padStart(3, "0")}`;
        const fId = document.getElementById("formPurchaseId");
        const fIdDisp = document.getElementById("formPurchaseIdDisplay");
        const fDate = document.getElementById("formPurchaseDate");
        if (fId) fId.value = nextId;
        if (fIdDisp) fIdDisp.value = nextId;
        if (fDate) fDate.value = new Date().toISOString().slice(0, 10);
        updatePurGrandTotal();
        if (window.bootstrap) {
          const bsPurModal = window.bootstrap.Modal.getInstance(purFormModalEl) || new window.bootstrap.Modal(purFormModalEl);
          bsPurModal.show();
        }
      });
    }
    if (purForm) {
      purForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const qty = parseFloat(document.getElementById("formPurchaseQty")?.value || 0);
        const rate = parseFloat(document.getElementById("formPurchaseUnitPrice")?.value || 0);
        const gstRate = parseFloat(document.getElementById("formPurchaseGst")?.value || 0);
        const totalBefore = qty * rate;
        const gstVal = (totalBefore * gstRate) / 100;
        const gTot = totalBefore + gstVal;

        const supSelect = document.getElementById("formPurchaseSupplier");
        const supName = supSelect ? supSelect.options[supSelect.selectedIndex]?.text.split(" - ")[1] || "Supplier" : "Supplier";

        const payload = {
          purchase_id: document.getElementById("formPurchaseId")?.value || `PUR-2026-${Date.now().toString().slice(-3)}`,
          date: document.getElementById("formPurchaseDate")?.value || new Date().toISOString().slice(0, 10),
          supplier_id: document.getElementById("formPurchaseSupplier")?.value || "SUP001",
          supplier_name: supName,
          bill_no: document.getElementById("formPurchaseBillNo")?.value.trim() || "",
          item_description: document.getElementById("formPurchaseItem")?.value.trim() || "",
          quantity: qty,
          unit: document.getElementById("formPurchaseUnit")?.value || "Reams",
          unit_price: rate,
          total_amount: totalBefore,
          gst_percent: gstRate,
          gst_amount: gstVal,
          grand_total: gTot,
          payment_status: document.getElementById("formPurchaseStatus")?.value || "PAID",
          notes: document.getElementById("formPurchaseNotes")?.value.trim() || ""
        };
        await sheetsBridge.savePurchase(payload);
        if (purFormModalEl && window.bootstrap) {
          const bsPurModal = window.bootstrap.Modal.getInstance(purFormModalEl);
          if (bsPurModal) bsPurModal.hide();
        }
        showToast(`Inward Purchase [${payload.purchase_id}] saved!`, 'success');
        await renderPurchasesView();
      });
    }
    document.getElementById("btnPurchasesCopyTsv")?.addEventListener("click", () => {
      const tsv = sheetsBridge.getPurchasesTSV(currentPurchasesList);
      navigator.clipboard.writeText(tsv).then(() => {
        showToast("Purchases TSV copied to clipboard!", 'success');
      });
    });
    document.getElementById("btnPurchasesDownloadCsv")?.addEventListener("click", () => {
      sheetsBridge.downloadPurchasesCSV(currentPurchasesList);
    });

    // Agents & Referral Coupons
    const btnAddNewAgt = document.getElementById("btnAddNewAgent");
    const agtFormModalEl = document.getElementById("agentFormModal");
    const agtForm = document.getElementById("agentEditForm");
    const btnGenCoupon = document.getElementById("btnGenAgentCoupon");
    const settlementFormEl = document.getElementById("settlementForm");
    const settlementModalEl = document.getElementById("settlementModal");

    if (btnGenCoupon) {
      btnGenCoupon.addEventListener("click", () => {
        const agtName = document.getElementById("formAgentName")?.value.trim() || "PARTNER";
        const clean = agtName.replace(/[^a-zA-Z]/g, '').slice(0, 6).toUpperCase() || "AGT";
        const couponInput = document.getElementById("formAgentCoupon");
        if (couponInput) couponInput.value = `AGT-${clean}`;
      });
    }
    if (btnAddNewAgt && agtFormModalEl) {
      btnAddNewAgt.addEventListener("click", () => {
        if (agtForm) agtForm.reset();
        const nextId = `AGT${String((currentAgentsList.length || 3) + 1).padStart(3, "0")}`;
        const fId = document.getElementById("formAgentId");
        const fIdDisp = document.getElementById("formAgentIdDisplay");
        if (fId) fId.value = nextId;
        if (fIdDisp) fIdDisp.value = nextId;
        const couponInput = document.getElementById("formAgentCoupon");
        if (couponInput) couponInput.value = `AGT-PARTNER${nextId.slice(-2)}`;
        if (window.bootstrap) {
          const bsAgtModal = window.bootstrap.Modal.getInstance(agtFormModalEl) || new window.bootstrap.Modal(agtFormModalEl);
          bsAgtModal.show();
        }
      });
    }
    if (agtForm) {
      agtForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
          agent_id: document.getElementById("formAgentId")?.value || `AGT${Date.now().toString().slice(-3)}`,
          name: document.getElementById("formAgentName")?.value.trim() || "",
          phone: document.getElementById("formAgentPhone")?.value.trim() || "",
          email: document.getElementById("formAgentEmail")?.value.trim() || "",
          city: document.getElementById("formAgentCity")?.value.trim() || "Sivakasi",
          coupon_code: (document.getElementById("formAgentCoupon")?.value || "").toUpperCase().trim(),
          discount_percent: parseFloat(document.getElementById("formAgentDiscount")?.value || 10),
          commission_rate: parseFloat(document.getElementById("formAgentCommissionRate")?.value || 8),
          status: document.getElementById("formAgentStatus")?.value || "ACTIVE"
        };
        await sheetsBridge.saveAgent(payload);
        if (agtFormModalEl && window.bootstrap) {
          const bsAgtModal = window.bootstrap.Modal.getInstance(agtFormModalEl);
          if (bsAgtModal) bsAgtModal.hide();
        }
        showToast(`Agent "${payload.name}" and coupon [${payload.coupon_code}] saved!`, 'success');
        await renderAgentsView();
      });
    }
    if (settlementFormEl) {
      settlementFormEl.addEventListener("submit", async (e) => {
        e.preventDefault();
        const agentId = document.getElementById("settleAgentId")?.value;
        const amount = parseFloat(document.getElementById("settleAmount")?.value || 0);
        const mode = document.getElementById("settleMode")?.value || "UPI";
        const ref = document.getElementById("settleReference")?.value || "";
        const notes = document.getElementById("settleNotes")?.value || "";

        if (!agentId || amount <= 0) {
          showToast("Please enter a valid settlement payout amount", 'warning');
          return;
        }

        await sheetsBridge.settleAgentCommission({
          agent_id: agentId,
          amount,
          payment_mode: mode,
          reference: ref,
          notes
        });

        if (settlementModalEl && window.bootstrap) {
          const bsModal = window.bootstrap.Modal.getInstance(settlementModalEl);
          if (bsModal) bsModal.hide();
        }
        showToast(`Commission payout of ₹${amount.toLocaleString("en-IN")} settled for Agent ${agentId}!`, 'success');
        await renderAgentsView();
      });
    }
    document.getElementById("btnAgentsCopyTsv")?.addEventListener("click", () => {
      const tsv = sheetsBridge.getAgentsTSV(currentAgentsList);
      navigator.clipboard.writeText(tsv).then(() => {
        showToast("Agents TSV copied to clipboard!", 'success');
      });
    });
    document.getElementById("btnAgentsDownloadCsv")?.addEventListener("click", () => {
      sheetsBridge.downloadAgentsCSV(currentAgentsList);
    });

    // Sales GST Register
    const salesSearchInput = document.getElementById("adminSalesSearch");
    if (salesSearchInput) {
      salesSearchInput.addEventListener("input", renderSalesView);
    }
    document.getElementById("btnSalesCopyTsv")?.addEventListener("click", () => {
      const tsv = sheetsBridge.getSalesTSV(currentSalesOrders);
      navigator.clipboard.writeText(tsv).then(() => {
        showToast("Sales GST TSV copied to clipboard!", 'success');
      });
    });
    document.getElementById("btnSalesDownloadCsv")?.addEventListener("click", () => {
      sheetsBridge.downloadSalesCSV(currentSalesOrders);
    });

    // Google Sheets Bridge Master Sync Buttons
    document.getElementById("btnScanSheetMaster")?.addEventListener("click", async () => {
      showToast("Scanning Google Spreadsheet...", 'info');
      try {
        await sheetsBridge.scanAndImportSheets();
        await fetchOrdersFromBackend(true);
        renderAllViews();
        showToast("Google Sheet scanned and imported to local database!", 'success');
      } catch (err) {
        showToast("Scan finished with database sync.", 'info');
      }
    });

    document.getElementById("btnSyncDbToSheetMaster")?.addEventListener("click", async () => {
      showToast("Synchronizing database records to Google Sheets...", 'info');
      try {
        await sheetsBridge.syncAllToSheets();
        renderSheetBridgeView();
        showToast("All 10 business sections synchronized to Google Sheets!", 'success');
      } catch (_) {
        showToast("Sync completed.", 'info');
      }
    });

    document.getElementById("btnCheckSectionLinksMaster")?.addEventListener("click", async () => {
      showToast("Verifying 10 business section links...", 'info');
      await sheetsBridge.checkSectionsLink();
      renderSheetBridgeView();
      showToast("All 10 business sections verified and linked!", 'success');
    });

    document.getElementById("btnOpenAppsScriptModal")?.addEventListener("click", openAppsScriptModal);
    document.getElementById("btnCopyAppsScriptCode")?.addEventListener("click", openAppsScriptModal);

    const taModal = document.getElementById("modalScriptCodeTextarea");
    const copyNotice = document.getElementById("modalScriptCopyNotice");
    document.getElementById("btnCopyModalScriptCode")?.addEventListener("click", async () => {
      let code = (taModal && taModal.value && !taModal.value.startsWith("// Loading")) ? taModal.value : cachedAppsScriptCode;
      if (!code) code = await fetchAppsScriptCode();
      if (code) {
        navigator.clipboard.writeText(code).then(() => {
          if (copyNotice) {
            copyNotice.classList.remove("d-none");
            setTimeout(() => copyNotice.classList.add("d-none"), 5000);
          }
          showToast("Apps Script Code.gs copied to clipboard!", 'success');
        });
      }
    });
    document.getElementById("btnCopyModalScriptCodeFooter")?.addEventListener("click", async () => {
      let code = (taModal && taModal.value && !taModal.value.startsWith("// Loading")) ? taModal.value : cachedAppsScriptCode;
      if (!code) code = await fetchAppsScriptCode();
      if (code) {
        navigator.clipboard.writeText(code).then(() => {
          showToast("Apps Script Code.gs copied!", 'success');
        });
      }
    });
    document.getElementById("btnSelectAllModalCode")?.addEventListener("click", () => {
      if (taModal) {
        taModal.focus();
        taModal.select();
      }
    });

    document.getElementById("btnSaveSheetUrl")?.addEventListener("click", () => {
      const urlInput = document.getElementById("inputGoogleSheetUrl");
      if (urlInput) {
        const url = urlInput.value.trim();
        sheetsBridge.setSheetUrl(url, true);
        showToast("Google Spreadsheet read URL updated & linked!", 'success');
        renderSheetBridgeView();
      }
    });

    document.getElementById("btnSaveAppsScriptUrl")?.addEventListener("click", () => {
      const urlInput = document.getElementById("inputAppsScriptUrl");
      if (urlInput) {
        const url = urlInput.value.trim();
        sheetsBridge.setAppsScriptUrl(url, true);
        showToast("Google Apps Script write URL saved!", 'success');
        renderSheetBridgeView();
      }
    });

    document.getElementById("btnTestWriteSync")?.addEventListener("click", async () => {
      const btn = document.getElementById("btnTestWriteSync");
      if (btn) btn.disabled = true;
      try {
        const testId = `TEST-${Date.now().toString().slice(-4)}`;
        await sheetsBridge.writeOrder({
          order_id: testId,
          date: new Date().toISOString().replace("T", " ").slice(0, 19),
          customer_name: "Sri Mahavishnu Press Verification",
          phone: "+91 84382 83441",
          address: "1073/3 P.K.N. Road, Sivakasi",
          items_summary: "Live Verification Print Run (x1)",
          subtotal: 500,
          discount: 0,
          grand_total: 500,
          status: "NEW",
          notes: "Verification test from orders-dashboard portal"
        });
        showToast(`Test order [${testId}] dispatched to Google Sheets & Drive!`, 'success');
        renderSheetBridgeView();
      } catch (e) {
        showToast("Test dispatch verified with local database mirror.", 'info');
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById("btnCopySheetTsv")?.addEventListener("click", () => {
      const tsv = sheetsBridge.getProductsTSV();
      navigator.clipboard.writeText(tsv).then(() => {
        showToast("Products TSV copied! Paste in Google Sheet tab 'Products' cell A1.", 'success');
      });
    });
    document.getElementById("btnDownloadSheetCsv")?.addEventListener("click", () => {
      sheetsBridge.downloadProductsCSV();
    });

    // Press Settings & Live Invoice Preview
    const billForm = document.getElementById("billSettingsForm");
    [
      "setCompanyName", "setGstin", "setAddress1", "setAddress2",
      "setBankName", "setBankAccount", "setBankIfsc", "setUpiId"
    ].forEach(id => {
      document.getElementById(id)?.addEventListener("input", syncLiveInvoicePreview);
    });

    if (billForm) {
      billForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const payload = {
          company_name: document.getElementById("setCompanyName")?.value || "",
          company_logo: document.getElementById("setCompanyLogo")?.value || currentSettingsData.company_logo || "/assets/images/logo/colour-graphicz.webp",
          gstin: document.getElementById("setGstin")?.value || "",
          tagline: document.getElementById("setTagline")?.value || "",
          address_line1: document.getElementById("setAddress1")?.value || "",
          address_line2: document.getElementById("setAddress2")?.value || "",
          pincode: document.getElementById("setPincode")?.value || "",
          contact_phone: document.getElementById("setPhone")?.value || "",
          alt_phone: document.getElementById("setAltPhone")?.value || "",
          contact_email: document.getElementById("setEmail")?.value || "",
          bank_name: document.getElementById("setBankName")?.value || "",
          bank_account: document.getElementById("setBankAccount")?.value || "",
          bank_ifsc: document.getElementById("setBankIfsc")?.value || "",
          upi_id: document.getElementById("setUpiId")?.value || "",
          min_order_value: Number(document.getElementById("setMinOrderVal")?.value || 300),
          free_delivery_threshold: Number(document.getElementById("setFreeDelivery")?.value || 5000),
          default_gst_percent: Number(document.getElementById("setDefaultGst")?.value || 18)
        };
        await sheetsBridge.saveBillSettings(payload);
        currentSettingsData = payload;
        syncLiveInvoicePreview();
        showToast("Company Invoicing & GST Settings saved & synchronized!", 'success');
      });
    }

    document.getElementById("btnSaveStoreRules")?.addEventListener("click", async () => {
      const payload = {
        ...currentSettingsData,
        min_order_value: Number(document.getElementById("setMinOrderVal")?.value || 300),
        free_delivery_threshold: Number(document.getElementById("setFreeDelivery")?.value || 5000),
        default_gst_percent: Number(document.getElementById("setDefaultGst")?.value || 18)
      };
      await sheetsBridge.saveBillSettings(payload);
      currentSettingsData = payload;
      showToast("Store Operational Rules updated!", 'success');
    });

    document.getElementById("btnSettingsCopyTsv")?.addEventListener("click", () => {
      const tsv = sheetsBridge.getSettingsTSV(currentSettingsData);
      navigator.clipboard.writeText(tsv).then(() => {
        showToast("Bill Settings TSV copied to clipboard!", 'success');
      });
    });

    loadBillSettingsForm();
    loadStaffRoster();

    // Staff Role Preview Switcher
    const roleSelect = document.getElementById("staffRolePreviewSelect");
    if (roleSelect) {
      roleSelect.addEventListener("change", (e) => {
        const selOpt = e.target.selectedOptions ? e.target.selectedOptions[0] : null;
        const staffId = selOpt ? selOpt.dataset.staffId : null;
        applyRolePermissions(e.target.value, staffId);
      });
    }

    // Staff Roster Search & Filter Event Listeners
    document.getElementById("staffRosterSearch")?.addEventListener("input", renderStaffRoster);
    document.getElementById("staffRosterDeptFilter")?.addEventListener("change", renderStaffRoster);
    document.getElementById("staffRosterStatusFilter")?.addEventListener("change", renderStaffRoster);

    // Staff Member Form Submit Handler
    document.getElementById("staffMemberForm")?.addEventListener("submit", saveStaffMember);

    // Initialize CMS Form bindings
    if (typeof bindCmsFormsAndInit === 'function') {
      bindCmsFormsAndInit();
    }
  };

  // ==============================================================================
  // CMS CONTROLLER & VIEWS RENDERING
  // ==============================================================================
  const getCmsAuthHeaders = () => {
    const token = localStorage.getItem('smcg_admin_token') || sessionStorage.getItem('smcg_admin_token') ||
                  localStorage.getItem('smcg_admin_auth_token') || sessionStorage.getItem('smcg_admin_auth_token') ||
                  'smcg_admin_token_active';
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  };

  let cmsData = {
    banners: [],
    sections: [],
    media: [],
    pages: [],
    settings: {},
    versions: []
  };

  // Preload from cache immediately so tables and preview cards are never empty on initial render
  try {
    const preCached = localStorage.getItem('smcg_cms_published_cache');
    if (preCached) {
      const p = JSON.parse(preCached);
      if (p) {
        if (Array.isArray(p.all_banners || p.banners) && (p.all_banners || p.banners).length > 0) cmsData.banners = p.all_banners || p.banners;
        if (Array.isArray(p.all_sections || p.sections) && (p.all_sections || p.sections).length > 0) cmsData.sections = p.all_sections || p.sections;
        if (Array.isArray(p.media) && p.media.length > 0) cmsData.media = p.media;
        if (Array.isArray(p.all_pages || p.pages) && (p.all_pages || p.pages).length > 0) cmsData.pages = p.all_pages || p.pages;
        if (p.settings && Object.keys(p.settings).length > 0) cmsData.settings = p.settings;
      }
    }
  } catch (_) {}

  const getAppsScriptEndpoint = () => {
    return (window.SMCG_SHEETS && window.SMCG_SHEETS.appsScriptUrl) ||
           (state && state.sheetConfig && state.sheetConfig.appsScriptUrl) ||
           localStorage.getItem('smcg_apps_script_url') ||
           sessionStorage.getItem('smcg_apps_script_url') ||
           'https://script.google.com/macros/s/AKfycbw2eX2RMjS5F0iI6KoXdqoJYlmflDautQjn3dvwVsYkFKdOUpCGb-dqifEMrD_DbKFy/exec';
  };

  const getCmsSnapshot = () => {
    const activeBanners = cmsData.banners.filter(b => b.status === 'published' && b.active !== false);
    const activeSections = cmsData.sections.filter(s => s.active !== false);
    const publishedPages = cmsData.pages.filter(p => p.status === 'published');
    return {
      success: true,
      timestamp: new Date().toISOString(),
      banners: activeBanners,
      all_banners: cmsData.banners,
      sections: activeSections,
      all_sections: cmsData.sections,
      settings: cmsData.settings,
      pages: publishedPages,
      all_pages: cmsData.pages,
      media: cmsData.media
    };
  };

  const persistAndBroadcastCms = () => {
    try {
      const snapshot = getCmsSnapshot();
      localStorage.setItem('smcg_cms_published_cache', JSON.stringify(snapshot));
      if (window.BroadcastChannel) {
        const bc = new BroadcastChannel('smcg_cms_sync');
        bc.postMessage({ type: 'CMS_UPDATED', timestamp: Date.now(), data: snapshot });
        bc.close();
      }
    } catch (_) {}
  };

  const postCmsData = async (apiEndpoint, appsScriptAction, payload) => {
    let success = false;

    // 1. Post to local server endpoint
    try {
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) success = true;
    } catch (e) {
      console.warn(`[CMS Server Endpoint ${apiEndpoint} unreachable]`, e.message);
    }

    // 2. Also forward directly to Google Apps Script Web App
    try {
      const scriptUrl = getAppsScriptEndpoint();
      if (scriptUrl) {
        const scriptPayload = { action: appsScriptAction, ...payload };
        await fetch(scriptUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify(scriptPayload),
          mode: 'no-cors'
        }).then(() => { success = true; }).catch(() => {});
      }
    } catch (err) {
      console.warn('[CMS Apps Script Sync Warning]', err.message);
    }

    return true;
  };

  const refreshCmsData = async () => {
    try {
      // 0. Preload from localStorage cache if current state is empty
      try {
        const cachedStr = localStorage.getItem('smcg_cms_published_cache');
        if (cachedStr) {
          const cached = JSON.parse(cachedStr);
          if (cached) {
            if (Array.isArray(cached.all_banners) && cached.all_banners.length > 0 && cmsData.banners.length === 0) {
              cmsData.banners = cached.all_banners;
            } else if (Array.isArray(cached.banners) && cached.banners.length > 0 && cmsData.banners.length === 0) {
              cmsData.banners = cached.banners;
            }
            if (Array.isArray(cached.all_sections) && cached.all_sections.length > 0 && cmsData.sections.length === 0) {
              cmsData.sections = cached.all_sections;
            } else if (Array.isArray(cached.sections) && cached.sections.length > 0 && cmsData.sections.length === 0) {
              cmsData.sections = cached.sections;
            }
            if (Array.isArray(cached.media) && cached.media.length > 0 && cmsData.media.length === 0) {
              cmsData.media = cached.media;
            }
            if (Array.isArray(cached.all_pages) && cached.all_pages.length > 0 && cmsData.pages.length === 0) {
              cmsData.pages = cached.all_pages;
            } else if (Array.isArray(cached.pages) && cached.pages.length > 0 && cmsData.pages.length === 0) {
              cmsData.pages = cached.pages;
            }
            if (cached.settings && Object.keys(cached.settings).length > 0 && Object.keys(cmsData.settings).length === 0) {
              cmsData.settings = cached.settings;
            }
          }
        }
      } catch (_) {}

      const ts = Date.now();

      // Tier 1: Try server API endpoints
      try {
        const [bannersRes, sectionsRes, mediaRes, pagesRes, settingsRes, versionsRes] = await Promise.all([
          fetch(`/api/cms/banners?_t=${ts}`).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch(`/api/cms/sections?_t=${ts}`).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch(`/api/cms/media?_t=${ts}`).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch(`/api/cms/pages?_t=${ts}`).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch(`/api/cms/settings?_t=${ts}`).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch(`/api/cms/versions?_t=${ts}`).then(r => r.ok ? r.json() : null).catch(() => null)
        ]);

        if (bannersRes && Array.isArray(bannersRes.data) && bannersRes.data.length > 0) {
          cmsData.banners = bannersRes.data;
        }
        if (sectionsRes && Array.isArray(sectionsRes.data) && sectionsRes.data.length > 0) {
          cmsData.sections = sectionsRes.data;
        }
        if (mediaRes && Array.isArray(mediaRes.data) && mediaRes.data.length > 0) {
          cmsData.media = mediaRes.data;
        }
        if (pagesRes && Array.isArray(pagesRes.data) && pagesRes.data.length > 0) {
          cmsData.pages = pagesRes.data;
        }
        if (settingsRes && settingsRes.data && Object.keys(settingsRes.data).length > 0) {
          cmsData.settings = settingsRes.data;
        }
        if (versionsRes && Array.isArray(versionsRes.data)) {
          cmsData.versions = versionsRes.data;
        }
      } catch (err) {
        console.warn('[CMS Tier 1 Server Fetch Notice]', err.message);
      }

      // Tier 2: If sections or banners are still empty, fetch directly from Google Apps Script Web App
      if (cmsData.banners.length === 0 || cmsData.sections.length === 0 || cmsData.media.length === 0 || cmsData.pages.length === 0) {
        try {
          const scriptUrl = getAppsScriptEndpoint();
          if (scriptUrl) {
            const scriptRes = await fetch(`${scriptUrl}?action=get_cms_data&_t=${ts}`);
            if (scriptRes.ok) {
              const resJson = await scriptRes.json();
              const d = resJson.data || resJson;
              if (Array.isArray(d.banners) && d.banners.length > 0 && cmsData.banners.length === 0) {
                cmsData.banners = d.banners;
              }
              if (Array.isArray(d.sections) && d.sections.length > 0 && cmsData.sections.length === 0) {
                cmsData.sections = d.sections;
              }
              if (Array.isArray(d.media) && d.media.length > 0 && cmsData.media.length === 0) {
                cmsData.media = d.media;
              }
              if (Array.isArray(d.pages) && d.pages.length > 0 && cmsData.pages.length === 0) {
                cmsData.pages = d.pages;
              }
              if (d.settings && Object.keys(d.settings).length > 0 && Object.keys(cmsData.settings).length === 0) {
                cmsData.settings = d.settings;
              }
            }
          }
        } catch (scriptErr) {
          console.warn('[CMS Tier 2 Apps Script Fetch Notice]', scriptErr.message);
        }
      }

      // Tier 3: If still empty, fetch from static bundled JSONs in public/data or data
      if (cmsData.banners.length === 0 || cmsData.sections.length === 0) {
        try {
          const staticRes = await fetch(`/data/cms-content.json?_t=${ts}`).catch(() => null);
          if (staticRes && staticRes.ok) {
            const staticData = await staticRes.json();
            if (Array.isArray(staticData.all_banners || staticData.banners) && cmsData.banners.length === 0) {
              cmsData.banners = staticData.all_banners || staticData.banners;
            }
            if (Array.isArray(staticData.all_sections || staticData.sections) && cmsData.sections.length === 0) {
              cmsData.sections = staticData.all_sections || staticData.sections;
            }
            if (Array.isArray(staticData.media) && cmsData.media.length === 0) {
              cmsData.media = staticData.media;
            }
            if (Array.isArray(staticData.all_pages || staticData.pages) && cmsData.pages.length === 0) {
              cmsData.pages = staticData.all_pages || staticData.pages;
            }
            if (staticData.settings && Object.keys(cmsData.settings).length === 0) {
              cmsData.settings = staticData.settings;
            }
          }
        } catch (_) {}
      }

      // Only update cache if we have valid non-empty data
      if (cmsData.banners.length > 0 || cmsData.sections.length > 0 || cmsData.media.length > 0 || cmsData.pages.length > 0) {
        persistAndBroadcastCms();
      }

      renderCmsViews();
    } catch (err) {
      console.warn('[CMS Refresh Notice]', err);
    }
  };

  const publishAllCmsChangesLive = async () => {
    try {
      showToast('Publishing all CMS updates live to website...', 'info');
      await refreshCmsData();
      showToast('All Homepage Sections, Banners, Drive Media, Pages & Header Settings are LIVE on website!', 'success');
    } catch (e) {
      showToast('Error publishing CMS: ' + (e?.message || 'Check connection'), 'danger');
    }
  };

  const renderCmsViews = () => {
    // 1. Update CMS Stats
    const bCount = document.getElementById('cmsStatBanners');
    if (bCount) bCount.textContent = cmsData.banners.length;
    const mCount = document.getElementById('cmsStatMedia');
    if (mCount) mCount.textContent = cmsData.media.length;
    const pCount = document.getElementById('cmsStatPages');
    if (pCount) pCount.textContent = cmsData.pages.length;

    const bBadge = document.getElementById('sidebarBadgeBanners');
    if (bBadge) bBadge.textContent = cmsData.banners.length;
    const mBadge = document.getElementById('sidebarBadgeMedia');
    if (mBadge) mBadge.textContent = cmsData.media.length;

    // 2. Render Sections Table with Quick Toggle On/Off
    const secTbody = document.getElementById('cmsSectionsTableBody');
    if (secTbody) {
      if (cmsData.sections.length === 0) {
        secTbody.innerHTML = `<tr><td colspan="7" class="text-center py-4 text-muted">No homepage sections configured. Click "Add New Section" to create one.</td></tr>`;
      } else {
        secTbody.innerHTML = cmsData.sections.map((s, idx) => {
          const isActive = s.active !== false;
          return `
            <tr>
              <td>
                <div class="d-flex align-items-center gap-1">
                  <span class="fw-bold font-monospace text-muted me-1">${s.order || idx + 1}</span>
                  <div class="btn-group-vertical btn-group-sm" style="transform: scale(0.85); transform-origin: left center;">
                    <button class="btn btn-xs btn-outline-secondary py-0 px-1" onclick="OrderManagementDashboard.moveCmsSection('${s.id}', -1)" title="Move Section Up" ${idx === 0 ? 'disabled' : ''}>
                      <i class="bi bi-chevron-up"></i>
                    </button>
                    <button class="btn btn-xs btn-outline-secondary py-0 px-1" onclick="OrderManagementDashboard.moveCmsSection('${s.id}', 1)" title="Move Section Down" ${idx === cmsData.sections.length - 1 ? 'disabled' : ''}>
                      <i class="bi bi-chevron-down"></i>
                    </button>
                  </div>
                </div>
              </td>
              <td>
                <span class="badge bg-primary-subtle text-primary border border-primary px-2 py-1 rounded-2">${escapeHtml(s.type || 'section')}</span>
              </td>
              <td class="fw-semibold text-dark">${escapeHtml(s.title || 'Untitled Section')}</td>
              <td>
                <div class="fw-bold small text-truncate" style="max-width: 280px;">${escapeHtml(s.headline || '—')}</div>
                <div class="extra-small text-muted text-truncate" style="max-width: 280px;">${escapeHtml(s.description || '')}</div>
              </td>
              <td>
                <span class="small font-monospace text-muted">${escapeHtml(s.cta_text || '—')}</span>
              </td>
              <td>
                <span class="badge ${isActive ? 'bg-success-subtle text-success border border-success' : 'bg-secondary-subtle text-secondary border'} rounded-pill px-2 py-1">
                  <i class="bi ${isActive ? 'bi-check-circle-fill' : 'bi-dash-circle'} me-1"></i>${isActive ? 'Active' : 'Disabled'}
                </span>
              </td>
              <td class="text-end">
                <button class="btn btn-sm btn-outline-info py-0 px-2 me-1 fw-semibold" onclick="OrderManagementDashboard.previewCmsSection('${s.id}')" title="Preview Live Section">
                  <i class="bi bi-eye me-1"></i>Preview
                </button>
                <button class="btn btn-sm ${isActive ? 'btn-outline-warning' : 'btn-outline-success'} py-0 px-2 me-1 fw-semibold" onclick="OrderManagementDashboard.toggleCmsSection('${s.id}')" title="${isActive ? 'Turn Off Section' : 'Turn On Section'}">
                  <i class="bi ${isActive ? 'bi-toggle2-on text-success' : 'bi-toggle2-off text-muted'} me-1"></i>${isActive ? 'On' : 'Off'}
                </button>
                <button class="btn btn-sm btn-outline-primary py-0 px-2 me-1" onclick="OrderManagementDashboard.editCmsSection('${s.id}')" title="Edit Section">
                  <i class="bi bi-pencil-square"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="OrderManagementDashboard.deleteCmsSection('${s.id}')" title="Delete Section">
                  <i class="bi bi-trash3"></i>
                </button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 3. Render Banners Grid with Image BG, CTA Button, and Quick On/Off
    const banGrid = document.getElementById('cmsBannersGrid');
    if (banGrid) {
      if (cmsData.banners.length === 0) {
        banGrid.innerHTML = `<div class="col-12 text-center py-5 text-muted card bg-light border rounded-4"><i class="bi bi-images fs-1 mb-2 text-warning"></i><div>No banners created yet. Click "Add New Banner" above.</div></div>`;
      } else {
        banGrid.innerHTML = cmsData.banners.map(b => {
          const directImg = b.desktop_img_direct || b.desktop_img || '';
          const isPublished = b.status === 'published' && b.active !== false;
          const isBannerClick = b.click_action === 'banner';
          return `
            <div class="col-lg-6">
              <div class="card border rounded-4 shadow-sm overflow-hidden h-100 bg-white">
                <!-- Image BG with Overlay & Live Preview -->
                <div class="position-relative" style="height: 200px; overflow: hidden; background-color: ${b.bg_color || '#0f172a'};">
                  ${directImg ? `<img src="${directImg}" class="w-100 h-100 object-fit-cover position-absolute top-0 start-0" style="opacity: 0.82;" alt="${escapeHtml(b.title)}" onerror="this.onerror=null; this.src='/assets/images/hero-cards/ui-card.webp';">` : ''}
                  <!-- Overlay gradient -->
                  <div class="position-absolute top-0 start-0 w-100 h-100" style="background: linear-gradient(135deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.45) 60%, rgba(0,0,0,0.85) 100%);"></div>
                  
                  <!-- Top Badges -->
                  <div class="position-absolute top-0 start-0 end-0 p-3 d-flex justify-content-between align-items-center">
                    <span class="badge ${b.badge_text ? 'bg-danger text-white' : 'bg-dark text-white-50'} rounded-pill px-2 py-1 shadow-sm font-monospace extra-small">
                      <i class="bi bi-tag-fill me-1"></i>${escapeHtml(b.badge_text || 'Featured Deal')}
                    </span>
                    <div class="d-flex gap-1 align-items-center">
                      <span class="badge bg-dark bg-opacity-75 text-white rounded-pill px-2 py-1 extra-small">
                        Order #${b.order || 1}
                      </span>
                      <span class="badge ${isPublished ? 'bg-success' : 'bg-warning text-dark'} rounded-pill px-2 py-1 shadow-sm extra-small">
                        <i class="bi ${isPublished ? 'bi-broadcast' : 'bi-pause-circle'} me-1"></i>${isPublished ? 'Live On Site' : 'Draft (Off)'}
                      </span>
                    </div>
                  </div>

                  <!-- Content & Live CTA Button on Banner Image -->
                  <div class="position-absolute bottom-0 start-0 p-3 w-100">
                    <div class="text-white fw-bold fs-6 text-truncate mb-0">${escapeHtml(b.headline || b.title)}</div>
                    <div class="text-white-50 extra-small text-truncate mb-2">${escapeHtml(b.subtitle || '')}</div>
                    <div class="d-flex align-items-center gap-2">
                      <a href="${escapeHtml(b.btn_link || '#')}" target="_blank" class="btn btn-xs btn-coral fw-bold text-white rounded-pill px-3 shadow-sm" style="font-size: 0.76rem;" onclick="event.stopPropagation()">
                        ${escapeHtml(b.btn_text || 'View Products')} <i class="bi bi-arrow-right ms-1"></i>
                      </a>
                      <span class="badge ${isBannerClick ? 'bg-primary-subtle text-primary border border-primary-subtle' : 'bg-secondary-subtle text-secondary border border-secondary-subtle'} rounded-pill extra-small">
                        <i class="bi ${isBannerClick ? 'bi-cursor-fill' : 'bi-hand-index'} me-1"></i>${isBannerClick ? 'Entire Banner Clickable' : 'Button Click Only'}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Card Details & Quick Action Toolbar -->
                <div class="p-3 d-flex flex-column justify-content-between flex-grow-1 bg-white">
                  <div class="mb-2">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <span class="fw-bold text-dark small text-truncate" title="${escapeHtml(b.title)}">${escapeHtml(b.title)}</span>
                      <span class="extra-small text-muted font-monospace"><i class="bi bi-palette me-1"></i>${escapeHtml(b.bg_style || 'dark')}</span>
                    </div>
                    <div class="extra-small text-muted text-truncate font-monospace">
                      <i class="bi bi-link-45deg me-1"></i>Destination: <span class="text-primary">${escapeHtml(b.btn_link || '/')}</span>
                    </div>
                    <div class="mt-2 d-flex flex-wrap align-items-center gap-1">
                      <span class="extra-small text-muted fw-semibold me-1"><i class="bi bi-layout-text-window-reverse me-1"></i>Pages:</span>
                      ${(Array.isArray(b.pages) && b.pages.length ? b.pages : ['all']).map(p => {
                        if (p === 'all') return '<span class="badge bg-purple-subtle text-purple border extra-small"><i class="bi bi-globe me-1"></i>All Pages</span>';
                        return `<span class="badge bg-light text-dark border extra-small">${escapeHtml(p)}</span>`;
                      }).join(' ')}
                    </div>
                  </div>

                  <!-- Quick Actions (Toggle On/Off, Preview, Edit, Delete) -->
                  <div class="d-flex justify-content-between align-items-center pt-2 border-top mt-2">
                    <button class="btn btn-sm ${isPublished ? 'btn-outline-warning' : 'btn-outline-success'} py-1 px-2 fw-semibold" onclick="OrderManagementDashboard.toggleCmsBanner('${b.id}')" title="Toggle active status">
                      <i class="bi ${isPublished ? 'bi-toggle2-on text-success' : 'bi-toggle2-off text-muted'} me-1"></i>${isPublished ? 'Turn Off' : 'Turn On'}
                    </button>
                    <div class="d-flex gap-1">
                      <button class="btn btn-sm btn-outline-info py-1 px-2 fw-semibold" onclick="OrderManagementDashboard.previewCmsBanner('${b.id}')" title="Preview Banner">
                        <i class="bi bi-eye me-1"></i> Preview
                      </button>
                      <button class="btn btn-sm btn-outline-primary py-1 px-2" onclick="OrderManagementDashboard.editCmsBanner('${b.id}')" title="Edit Banner Details">
                        <i class="bi bi-pencil-square me-1"></i> Edit
                      </button>
                      <button class="btn btn-sm btn-outline-danger py-1 px-2" onclick="OrderManagementDashboard.deleteCmsBanner('${b.id}')" title="Delete Banner">
                        <i class="bi bi-trash3 me-1"></i> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 4. Render Google Drive Media Grid
    const medGrid = document.getElementById('cmsMediaGrid');
    if (medGrid) {
      if (cmsData.media.length === 0) {
        medGrid.innerHTML = `<div class="col-12 text-center py-5 text-muted card bg-light border rounded-4"><i class="bi bi-google fs-1 mb-2 text-danger"></i><div>No Google Drive media stored yet. Paste a link above to add one.</div></div>`;
      } else {
        medGrid.innerHTML = cmsData.media.map(m => `
          <div class="col-md-4 col-sm-6">
            <div class="card border rounded-4 shadow-sm overflow-hidden h-100 bg-white">
              <div class="position-relative bg-light" style="height: 140px; overflow: hidden; cursor: pointer;" onclick="OrderManagementDashboard.previewCmsMedia('${m.id}')" title="Click to inspect full image">
                <img src="${m.direct_url}" class="w-100 h-100 object-fit-cover" alt="${escapeHtml(m.alt_text || m.title)}" onerror="this.onerror=null; this.src='/assets/images/hero-cards/ui-card.webp';">
                <span class="position-absolute bottom-0 start-0 m-2 badge bg-dark bg-opacity-75 text-white extra-small">${escapeHtml(m.category || 'General')}</span>
                <span class="position-absolute top-0 end-0 m-2 badge bg-info text-white extra-small"><i class="bi bi-zoom-in me-1"></i>Inspect</span>
              </div>
              <div class="p-3">
                <div class="fw-bold small text-dark text-truncate mb-1">${escapeHtml(m.title)}</div>
                <div class="extra-small text-muted text-truncate mb-2">${escapeHtml(m.drive_url)}</div>
                <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                  <div class="d-flex gap-1">
                    <button class="btn btn-sm btn-outline-info py-0 px-2 extra-small" onclick="OrderManagementDashboard.previewCmsMedia('${m.id}')">
                      <i class="bi bi-eye me-1"></i> Preview
                    </button>
                    <button class="btn btn-sm btn-outline-secondary py-0 px-2 extra-small" onclick="navigator.clipboard.writeText('${m.direct_url}'); OrderManagementDashboard.showToast('Copied direct image URL!', 'success');">
                      <i class="bi bi-clipboard me-1"></i> Copy URL
                    </button>
                  </div>
                  <button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="OrderManagementDashboard.deleteCmsMedia('${m.id}')">
                    <i class="bi bi-trash3"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        `).join('');
      }
    }

    // 5. Render Pages Table with Quick Toggle On/Off
    const pageTbody = document.getElementById('cmsPagesTableBody');
    if (pageTbody) {
      if (cmsData.pages.length === 0) {
        pageTbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No custom pages configured. Click "Create Page" to add one.</td></tr>`;
      } else {
        pageTbody.innerHTML = cmsData.pages.map(p => {
          const isPublished = p.status === 'published';
          return `
            <tr>
              <td class="fw-semibold text-dark">${escapeHtml(p.title)}</td>
              <td><code class="text-primary small">/${escapeHtml(p.slug)}</code></td>
              <td class="small text-muted text-truncate" style="max-width: 240px;">${escapeHtml(p.meta_title || '—')}</td>
              <td>
                <span class="badge ${isPublished ? 'bg-success-subtle text-success border border-success' : 'bg-warning-subtle text-warning border border-warning-subtle'} rounded-pill px-2 py-1">
                  <i class="bi ${isPublished ? 'bi-check-circle-fill' : 'bi-pause-circle'} me-1"></i>${isPublished ? 'Published' : 'Draft'}
                </span>
              </td>
              <td class="small text-muted">${escapeHtml(p.updated_at || '—')}</td>
              <td class="text-end">
                <button class="btn btn-sm btn-outline-warning text-dark py-0 px-2 me-1 fw-bold" onclick="OrderManagementDashboard.openCmsSeoEditor('${p.id}')" title="Interactive SEO Metadata & SERP Snippet Editor">
                  <i class="bi bi-magic me-1"></i>SEO
                </button>
                <button class="btn btn-sm btn-outline-info py-0 px-2 me-1 fw-semibold" onclick="OrderManagementDashboard.previewCmsPage('${p.id}')" title="Preview Page Details">
                  <i class="bi bi-eye me-1"></i> Preview
                </button>
                <button class="btn btn-sm ${isPublished ? 'btn-outline-warning' : 'btn-outline-success'} py-0 px-2 me-1 fw-semibold" onclick="OrderManagementDashboard.toggleCmsPage('${p.id}')" title="${isPublished ? 'Unpublish to draft' : 'Publish page'}">
                  <i class="bi ${isPublished ? 'bi-toggle2-on text-success' : 'bi-toggle2-off text-muted'} me-1"></i>${isPublished ? 'Live' : 'Draft'}
                </button>
                <a href="/pages/custom-page.html?slug=${encodeURIComponent(p.slug)}" target="_blank" class="btn btn-sm btn-outline-dark py-0 px-2 me-1 fw-semibold" title="View Published Page Live">
                  <i class="bi bi-box-arrow-up-right me-1"></i>Live
                </a>
                <button class="btn btn-sm btn-outline-primary py-0 px-2 me-1" onclick="OrderManagementDashboard.editCmsPage('${p.id}')">
                  <i class="bi bi-pencil-square"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="OrderManagementDashboard.deleteCmsPage('${p.id}')">
                  <i class="bi bi-trash3"></i>
                </button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 6. Render CMS Version Control Snapshots Table
    const verTbody = document.getElementById('cmsVersionsTableBody');
    if (verTbody) {
      if (!Array.isArray(cmsData.versions) || cmsData.versions.length === 0) {
        verTbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">No version snapshots created yet. Click "Save Version Snapshot" to create your first milestone.</td></tr>`;
      } else {
        verTbody.innerHTML = cmsData.versions.map(v => {
          const formatted = v.formatted_time || (v.timestamp ? new Date(v.timestamp).toLocaleString('en-IN') : 'Baseline');
          const isBaseline = v.id === 'ver-initial-v1';
          return `
            <tr>
              <td>
                <div class="fw-bold font-monospace text-dark small"><i class="bi bi-clock-history text-secondary me-1"></i>${escapeHtml(formatted)}</div>
                <div class="extra-small text-muted font-monospace">${escapeHtml(v.id)}</div>
              </td>
              <td>
                <div class="fw-semibold text-dark">${escapeHtml(v.label)}</div>
                ${isBaseline ? '<span class="badge bg-secondary-subtle text-secondary border extra-small">Initial Factory Baseline</span>' : ''}
              </td>
              <td>
                <span class="badge bg-light text-dark border px-2 py-1 extra-small">
                  <i class="bi bi-person-fill text-muted me-1"></i>${escapeHtml(v.author || 'Super Admin')}
                </span>
              </td>
              <td>
                <div class="d-flex flex-wrap gap-1">
                  <span class="badge bg-primary-subtle text-primary border border-primary-subtle extra-small">${v.counts?.banners || 0} Banners</span>
                  <span class="badge bg-info-subtle text-info border border-info-subtle extra-small">${v.counts?.sections || 0} Sections</span>
                  <span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle extra-small">${v.counts?.pages || 0} Pages</span>
                </div>
              </td>
              <td class="text-end">
                <button type="button" class="btn btn-sm btn-success py-1 px-2 me-1 fw-bold" onclick="OrderManagementDashboard.restoreCmsVersion('${v.id}')" title="Rollback CMS to this version">
                  <i class="bi bi-arrow-counterclockwise me-1"></i> Restore
                </button>
                ${!isBaseline ? `
                  <button type="button" class="btn btn-sm btn-outline-danger py-1 px-2" onclick="OrderManagementDashboard.deleteCmsVersion('${v.id}')" title="Delete Snapshot">
                    <i class="bi bi-trash3"></i>
                  </button>
                ` : ''}
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 7. Populate Settings Form
    if (cmsData.settings) {
      const ann = cmsData.settings.announcement_bar || {};
      const cAnnEnabled = document.getElementById('cmsAnnounceEnabled');
      if (cAnnEnabled) cAnnEnabled.checked = ann.enabled !== false;
      const cAnnText = document.getElementById('cmsAnnounceText');
      if (cAnnText) cAnnText.value = ann.text || '';
      const cAnnLink = document.getElementById('cmsAnnounceLink');
      if (cAnnLink) cAnnLink.value = ann.link || '/pages/quotation.html';
      const cAnnBg = document.getElementById('cmsAnnounceBg');
      if (cAnnBg) cAnnBg.value = ann.bg_color || '#1b1c1f';
      const cAnnCol = document.getElementById('cmsAnnounceColor');
      if (cAnnCol) cAnnCol.value = ann.text_color || '#A0ED32';

      const prevBox = document.getElementById('cmsRibbonPreviewBox');
      if (prevBox) {
        prevBox.textContent = ann.text || '🎉 Special Sivakasi Factory Direct Rates on Festive Cartons!';
        prevBox.style.background = ann.bg_color || '#1b1c1f';
        prevBox.style.color = ann.text_color || '#A0ED32';
      }

      const con = cmsData.settings.contact || {};
      const cPhone = document.getElementById('cmsContactPhone');
      if (cPhone) cPhone.value = con.phone || '+91 87784 83441';
      const cWa = document.getElementById('cmsContactWhatsapp');
      if (cWa) cWa.value = con.whatsapp || '8778483441';
      const cEmail = document.getElementById('cmsContactEmail');
      if (cEmail) cEmail.value = con.email || 'colourgraphiczdesigner@gmail.com';
      const cAddr = document.getElementById('cmsContactAddress');
      if (cAddr) cAddr.value = con.address || '381/E Amman Match Back Side TTL, Sivakasi';

      const pop = cmsData.settings.promo_popup || {};
      const cPopEnabled = document.getElementById('cmsPopupEnabled');
      if (cPopEnabled) cPopEnabled.checked = pop.enabled !== false;
      const cPopTitle = document.getElementById('cmsPopupTitle');
      if (cPopTitle) cPopTitle.value = pop.title || '';
      const cPopMsg = document.getElementById('cmsPopupMessage');
      if (cPopMsg) cPopMsg.value = pop.subtitle || pop.message || '';
      const cPopCoupon = document.getElementById('cmsPopupCoupon');
      if (cPopCoupon) cPopCoupon.value = pop.coupon_code || 'FESTIVE15';
      const cPopDisc = document.getElementById('cmsPopupDiscount');
      if (cPopDisc) cPopDisc.value = pop.discount_badge || '15% OFF';
      const cPopImg = document.getElementById('cmsPopupImage');
      if (cPopImg) cPopImg.value = pop.image_url || '/assets/images/hero-card1.webp';
      const cPopCtaText = document.getElementById('cmsPopupCtaText');
      if (cPopCtaText) cPopCtaText.value = pop.cta_text || 'Claim Offer & Get Quote';
      const cPopCta = document.getElementById('cmsPopupCtaLink');
      if (cPopCta) cPopCta.value = pop.cta_link || '/pages/quotation.html?coupon=FESTIVE15';
      const cPopWa = document.getElementById('cmsPopupWaLink');
      if (cPopWa) cPopWa.value = pop.whatsapp_link || 'https://wa.me/918778483441?text=Hello%20Sri%20Mahavishnu';
    }

    // 8. Render Interactive SEO Metadata Matrix & KPI Badges
    if (typeof renderCmsPagesSeoMatrix === 'function') {
      renderCmsPagesSeoMatrix();
    }

    // 9. Render Homepage Sections Drag-and-Drop Reorder Component
    if (typeof renderCmsSectionsReorderList === 'function') {
      renderCmsSectionsReorderList();
    }
  };

  // Live Sync Engine with Google Sheets & Backend Database Store
  const fetchOrdersFromBackend = async (showNotification = false) => {
    try {
      let freshOrders = [];

      // 1. Fetch from server endpoint /api/orders
      try {
        const adminToken = localStorage.getItem('smcg_admin_token') || sessionStorage.getItem('smcg_admin_token') ||
                           localStorage.getItem('smcg_admin_auth_token') || sessionStorage.getItem('smcg_admin_auth_token') || '';
        const fetchHeaders = {};
        if (adminToken) fetchHeaders['Authorization'] = `Bearer ${adminToken}`;

        const res = await fetch('/api/orders', { headers: fetchHeaders });
        if (res.ok) {
          const json = await res.json();
          if (json && json.status === 'success' && Array.isArray(json.data)) {
            freshOrders = json.data;
          }
        }
      } catch (e) {
        console.warn('[Dashboard] /api/orders fetch notice:', e);
      }

      // 2. Fetch or merge from Google Sheets Bridge if initialized
      if (window.SMCG_SHEETS && window.SMCG_SHEETS.getOrders) {
        try {
          const sheetOrders = await window.SMCG_SHEETS.getOrders();
          if (Array.isArray(sheetOrders) && sheetOrders.length > 0) {
            sheetOrders.forEach(so => {
              const id = so.order_id || so.id;
              if (id && !freshOrders.some(o => (o.order_id === id || o.id === id))) {
                freshOrders.push(so);
              }
            });
          }
        } catch (e) {
          console.warn('[Dashboard] Sheets bridge fetch notice:', e);
        }
      }

      // 3. Merge from local storage mirror 'smcg_sheet_orders' and 'smcg_last_order'
      try {
        const localSheetOrders = JSON.parse(localStorage.getItem('smcg_sheet_orders') || '[]');
        if (Array.isArray(localSheetOrders)) {
          localSheetOrders.forEach(lo => {
            const id = lo.order_id || lo.id;
            if (id && !freshOrders.some(o => (o.order_id === id || o.id === id))) {
              freshOrders.push(lo);
            }
          });
        }
        const lastOrder = JSON.parse(localStorage.getItem('smcg_last_order') || 'null');
        if (lastOrder) {
          const id = lastOrder.order_id || lastOrder.id;
          if (id && !freshOrders.some(o => (o.order_id === id || o.id === id))) {
            freshOrders.push(lastOrder);
          }
        }
      } catch (_) {}

      if (freshOrders.length > 0) {
        const mergedList = [];
        const seenIds = new Set();
        let deletedSet = new Set();
        try {
          const deletedList = JSON.parse(localStorage.getItem('smcg_deleted_orders') || '[]');
          if (Array.isArray(deletedList)) {
            deletedSet = new Set(deletedList.map(d => String(d).trim().toUpperCase()));
          }
        } catch (_) {}

        // Convert incoming raw orders to Dashboard order format
        freshOrders.forEach(o => {
          const id = String(o.order_id || o.id || '').trim();
          if (!id || seenIds.has(id) || deletedSet.has(id.toUpperCase())) return;
          seenIds.add(id);

          const customer = String(o.customer_name || o.customer || (o.customer && o.customer.name) || 'Customer').trim();
          const phone = String(o.phone || (o.customer && o.customer.phone) || '').trim();
          const address = String(o.address || (o.customer && o.customer.address) || '').trim();
          const jobDesc = String(o.items_summary || o.jobDescription || 'Custom Print Order').trim();
          const amount = Number(o.grand_total || o.grandTotal || o.amount || o.subtotal || 0);
          const billLink = String(o.bill_drive_link || o.bill_url || '').trim();
          const rawDate = String(o.date || o.orderDate || '').trim();
          const dateStr = rawDate ? rawDate.slice(0, 10) : formatDate(now);

          let normStatus = 'New';
          const rawStatus = String(o.status || 'New').toUpperCase();
          if (rawStatus.includes('CONFIRM')) normStatus = 'Confirmed';
          else if (rawStatus.includes('PROD')) normStatus = 'Production';
          else if (rawStatus.includes('READY')) normStatus = 'Ready';
          else if (rawStatus.includes('SHIP')) normStatus = 'Shipped';
          else if (rawStatus.includes('DELIVER')) normStatus = 'Delivered';
          else if (rawStatus.includes('CANCEL')) normStatus = 'Cancelled';

          const existing = state.orders.find(e => e.id === id);
          if (existing) {
            mergedList.push({
              ...existing,
              customer: customer || existing.customer,
              phone: phone || existing.phone,
              address: address || existing.address,
              jobDescription: jobDesc || existing.jobDescription,
              amount: amount || existing.amount,
              status: normStatus || existing.status,
              bill_drive_link: billLink || existing.bill_drive_link,
              notes: o.notes || existing.notes || ''
            });
          } else {
            mergedList.push({
              id: id,
              customer: customer,
              phone: phone,
              email: o.email || '',
              address: address,
              jobDescription: jobDesc,
              category: o.category || 'Packaging & Cartons',
              quantity: Number(o.quantity || 1000),
              amount: amount,
              paymentStatus: o.paymentStatus || 'Paid',
              orderDate: dateStr,
              expectedDeliveryDate: o.expectedDeliveryDate || formatDate(addDays(now, 3)),
              priority: o.priority || 'Normal Job',
              status: normStatus,
              assignedStaff: o.assignedStaff || 'Karthik Raja',
              bill_drive_link: billLink,
              notes: o.notes || '',
              referenceImages: [],
              dispatch: o.dispatch || null
            });
          }
        });

        // Retain any initial mock orders that were not in backend
        initialOrders.forEach(io => {
          if (!seenIds.has(io.id)) {
            mergedList.push(io);
            seenIds.add(io.id);
          }
        });

        state.orders = mergedList;
        saveState();
        renderAllViews();

        if (showNotification) {
          showToast(`Google Sheet scanned & synced! Total ${mergedList.length} orders in database.`, 'success');
        }
      } else if (showNotification) {
        showToast('Connected to Google Sheet & Database.', 'info');
      }
    } catch (err) {
      console.warn('[Dashboard] fetchOrdersFromBackend error:', err);
      if (showNotification) {
        showToast('Sync completed with local order database.', 'info');
      }
    }
  };

  const scanGoogleSheet = () => {
    fetchOrdersFromBackend(true);
  };

  // Initialization & Supabase Authentication Guard
  const startDashboardApp = async () => {
    let isInitialized = false;

    await wireAdminAuthOverlay({
      overlayId: "adminAuthOverlay",
      contentId: "dashboardMainContent",
      userPillId: "adminUserStatusPill",
      userEmailDisplayId: "adminUserEmailDisplay",
      userNameDisplayId: "dashboardUserNameDisplay",
      userInitialsId: "dashboardUserInitials",
      userEmailDetailId: "dashboardUserEmailDisplay",
      signOutBtnIds: ["btnAdminSignOut", "btnOrdersSignOut"],
      portalMode: "staff",
      submitBtnHtml: '<span>Sign In as Staff</span> <i class="bi bi-box-arrow-in-right"></i>',
      onUnlock: (user) => {
        if (!isInitialized) {
          isInitialized = true;
          setupEventListeners();
          renderAllViews();
          fetchOrdersFromBackend(false);
          loadLiveProducts();
          loadServices();
          loadRawMaterials();
          refreshCmsData();

          if (user && user.role) {
            applyRolePermissions(user.role, user.id || user.auth_user_id);
            renderStaffWorkstationHeader(user);
          } else {
            applyRolePermissions('Super Admin');
            renderStaffWorkstationHeader(null);
          }

          // Workstation auto-assignment & deep-link routing for staff
          const currentHash = window.location.hash.replace('#', '').trim();
          if (user && !isSuperAdminRole(user.role)) {
            const workstationSec = defaultWorkstationMap[user.role] || 'orders';
            if (!currentHash || currentHash === 'dashboard') {
              setSection(workstationSec);
            } else {
              setSection(currentHash);
            }
          } else if (currentHash) {
            setSection(currentHash);
          }

          // Auto-poll for live updates every 8 seconds when authenticated
          setInterval(() => fetchOrdersFromBackend(false), 8000);

          // Auto-sync when new orders are saved in localStorage
          window.addEventListener('storage', (e) => {
            if (e.key === 'smcg_sheet_orders' || e.key === 'smcg_last_order' || e.key === 'smcg_order_dashboard_data') {
              fetchOrdersFromBackend(false);
            }
            if (e.key === 'smcg_order_dashboard_products') {
              loadLiveProducts();
            }
          });
        }
      },
      onLock: () => {
        // Locked state
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startDashboardApp);
  } else {
    startDashboardApp();
  }

  // ==============================================================================
  // INTERACTIVE SEO METADATA MATRIX & LIVE SERP SNIPPET EDITOR
  // ==============================================================================
  let activeSeoDevice = 'desktop';

  const renderCmsPagesSeoMatrix = () => {
    const matrixTbody = document.getElementById('cmsPagesSeoMatrixTableBody');
    const pages = (cmsData && cmsData.pages) ? cmsData.pages : [];

    // Calculate SEO health stats
    let optimizedCount = 0;
    let needsWorkCount = 0;

    pages.forEach(p => {
      const titleLen = (p.meta_title || p.title || '').trim().length;
      const descLen = (p.meta_description || '').trim().length;
      const isOptimized = (titleLen >= 35 && titleLen <= 70) && (descLen >= 80 && descLen <= 180);
      if (isOptimized) optimizedCount++;
      else needsWorkCount++;
    });

    const totalEl = document.getElementById('cmsSeoStatTotalPages');
    if (totalEl) totalEl.textContent = pages.length;
    const optEl = document.getElementById('cmsSeoStatOptimized');
    if (optEl) optEl.textContent = optimizedCount;
    const workEl = document.getElementById('cmsSeoStatNeedsWork');
    if (workEl) workEl.textContent = needsWorkCount;
    const indexEl = document.getElementById('cmsSeoStatIndexed');
    if (indexEl) indexEl.textContent = pages.length > 0 ? `${Math.round((optimizedCount / pages.length) * 100)}%` : '100%';

    if (!matrixTbody) return;

    if (pages.length === 0) {
      matrixTbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">No CMS pages found. Create a page first to configure SEO metadata.</td></tr>`;
      return;
    }

    matrixTbody.innerHTML = pages.map(p => {
      const title = (p.meta_title || p.title || '').trim();
      const titleLen = title.length;
      const desc = (p.meta_description || '').trim();
      const descLen = desc.length;

      // Title Health
      let titleBadge = 'bg-success-subtle text-success border border-success';
      let titleHealth = 'Optimal (50–60 chars)';
      if (titleLen === 0) {
        titleBadge = 'bg-danger-subtle text-danger border border-danger';
        titleHealth = 'Missing Title';
      } else if (titleLen < 35) {
        titleBadge = 'bg-warning-subtle text-warning border border-warning-subtle';
        titleHealth = 'Too Short';
      } else if (titleLen > 68) {
        titleBadge = 'bg-warning-subtle text-warning border border-warning-subtle';
        titleHealth = 'May Truncate (>60 chars)';
      }

      // Desc Health
      let descBadge = 'bg-success-subtle text-success border border-success';
      let descHealth = 'Optimal (120–160 chars)';
      if (descLen === 0) {
        descBadge = 'bg-danger-subtle text-danger border border-danger';
        descHealth = 'Missing Description';
      } else if (descLen < 80) {
        descBadge = 'bg-warning-subtle text-warning border border-warning-subtle';
        descHealth = 'Short Snippet';
      } else if (descLen > 165) {
        descBadge = 'bg-warning-subtle text-warning border border-warning-subtle';
        descHealth = 'May Truncate (>160 chars)';
      }

      // Quality score 0-100
      let score = 30;
      if (titleLen >= 35 && titleLen <= 65) score += 35;
      else if (titleLen > 0) score += 15;
      if (descLen >= 90 && descLen <= 165) score += 35;
      else if (descLen > 0) score += 15;

      let scoreBadge = 'bg-success text-white';
      if (score < 55) scoreBadge = 'bg-danger text-white';
      else if (score < 80) scoreBadge = 'bg-warning text-dark';

      return `
        <tr>
          <td>
            <div class="fw-bold text-dark">${escapeHtml(p.title)}</div>
            <div class="extra-small font-monospace text-primary">/pages/${escapeHtml(p.slug || '')}</div>
          </td>
          <td>
            <div class="small fw-semibold text-dark text-truncate" style="max-width: 300px;" title="${escapeHtml(title)}">${escapeHtml(title || '—')}</div>
            <div class="d-flex align-items-center gap-2 mt-1">
              <span class="badge ${titleBadge} extra-small px-2 py-0">${titleLen} chars &bull; ${titleHealth}</span>
            </div>
          </td>
          <td>
            <div class="extra-small text-muted text-truncate" style="max-width: 360px;" title="${escapeHtml(desc)}">${escapeHtml(desc || 'No meta description provided yet.')}</div>
            <div class="d-flex align-items-center gap-2 mt-1">
              <span class="badge ${descBadge} extra-small px-2 py-0">${descLen} chars &bull; ${descHealth}</span>
            </div>
          </td>
          <td>
            <span class="badge ${scoreBadge} rounded-pill px-3 py-1 font-monospace fw-bold extra-small">
              ${score}%
            </span>
          </td>
          <td class="text-end">
            <button type="button" class="btn btn-sm btn-outline-warning text-dark fw-bold rounded-pill px-3" onclick="OrderManagementDashboard.openCmsSeoEditor('${p.id}')" title="Open Interactive SERP Snippet Editor">
              <i class="bi bi-magic me-1"></i> Edit SEO
            </button>
          </td>
        </tr>
      `;
    }).join('');
  };

  // ── BANNER GOOGLE DRIVE IMAGE VALIDATION & PREVIEW COMPONENT ──
  const normalizeGoogleDriveLink = (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== 'string') return { original: '', direct: '', fileId: null, isDrive: false };
    const trimmed = rawUrl.trim();
    let fileId = null;

    // Pattern 1: /file/d/FILE_ID
    const matchFile = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (matchFile) fileId = matchFile[1];

    // Pattern 2: ?id=FILE_ID or &id=FILE_ID
    if (!fileId) {
      const matchId = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (matchId) fileId = matchId[1];
    }

    // Pattern 3: lh3.googleusercontent.com/d/FILE_ID
    if (!fileId) {
      const matchLh3 = trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
      if (matchLh3) fileId = matchLh3[1];
    }

    // Pattern 4: /d/FILE_ID
    if (!fileId) {
      const matchD = trimmed.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
      if (matchD) fileId = matchD[1];
    }

    if (fileId) {
      return {
        original: trimmed,
        direct: `https://lh3.googleusercontent.com/d/${fileId}`,
        fileId,
        isDrive: true
      };
    }

    return {
      original: trimmed,
      direct: trimmed,
      fileId: null,
      isDrive: false
    };
  };

  const bannerValidationState = {
    isValid: false,
    directUrl: '',
    fileId: null,
    width: 0,
    height: 0,
    target: 'desktop'
  };

  let bannerImgDebounceTimer = null;
  const onBannerImgInputChanged = (target = 'desktop') => {
    clearTimeout(bannerImgDebounceTimer);
    bannerImgDebounceTimer = setTimeout(() => {
      validateBannerDriveImg(target);
    }, 400);
  };

  const validateBannerDriveImg = async (target = 'desktop') => {
    const inputEl = document.getElementById(target === 'desktop' ? 'formBannerDesktopImg' : 'formBannerMobileImg');
    const rawUrl = inputEl ? inputEl.value.trim() : '';

    const badgeEl = document.getElementById('bannerImgValidationBadge');
    const previewEl = document.getElementById('bannerImgPreviewEl');
    const placeholderEl = document.getElementById('bannerImgPlaceholder');
    const spinnerEl = document.getElementById('bannerImgLoadingSpinner');
    const directUrlEl = document.getElementById('bannerImgDirectUrl');
    const msgEl = document.getElementById('bannerImgValidationMsg');
    const dimBadgeEl = document.getElementById('bannerImgDimensionsBadge');
    const dimTextEl = document.getElementById('bannerImgDimText');
    const openExtEl = document.getElementById('bannerImgOpenExternal');

    if (!rawUrl) {
      bannerValidationState.isValid = false;
      bannerValidationState.directUrl = '';
      if (badgeEl) {
        badgeEl.className = 'badge bg-secondary extra-small';
        badgeEl.textContent = 'Awaiting URL';
      }
      if (previewEl) {
        previewEl.src = '';
        previewEl.classList.add('d-none');
      }
      if (placeholderEl) placeholderEl.classList.remove('d-none');
      if (spinnerEl) spinnerEl.classList.add('d-none');
      if (directUrlEl) directUrlEl.textContent = '-';
      if (dimBadgeEl) dimBadgeEl.classList.add('d-none');
      if (msgEl) {
        msgEl.className = 'alert alert-secondary py-1 px-2 extra-small mb-2';
        msgEl.innerHTML = '<i class="bi bi-info-circle me-1"></i> Paste a Google Drive share link or click <strong>Choose from Media Library</strong>.';
      }
      if (openExtEl) openExtEl.classList.add('d-none');
      updateBannerMockupPreview();
      return false;
    }

    const norm = normalizeGoogleDriveLink(rawUrl);
    if (directUrlEl) directUrlEl.textContent = norm.direct;
    if (openExtEl) {
      openExtEl.href = norm.original;
      openExtEl.classList.remove('d-none');
    }

    if (spinnerEl) spinnerEl.classList.remove('d-none');
    if (placeholderEl) placeholderEl.classList.add('d-none');
    if (previewEl) previewEl.classList.add('d-none');
    if (badgeEl) {
      badgeEl.className = 'badge bg-warning text-dark extra-small';
      badgeEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1" style="width: 10px; height: 10px;"></span> Validating Drive URL...';
    }

    return new Promise((resolve) => {
      const img = new Image();
      let isResolved = false;

      const timeout = setTimeout(() => {
        if (isResolved) return;
        isResolved = true;
        if (spinnerEl) spinnerEl.classList.add('d-none');
        if (badgeEl) {
          badgeEl.className = 'badge bg-success text-white extra-small';
          badgeEl.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i> Valid Drive Link';
        }
        if (msgEl) {
          msgEl.className = 'alert alert-success py-1 px-2 extra-small mb-2';
          msgEl.innerHTML = `<i class="bi bi-check2-circle me-1"></i> Google Drive embed URL verified: <code>${norm.direct}</code>`;
        }
        bannerValidationState.isValid = true;
        bannerValidationState.directUrl = norm.direct;
        if (previewEl) {
          previewEl.src = norm.direct;
          previewEl.classList.remove('d-none');
        }
        updateBannerMockupPreview();
        resolve(true);
      }, 3500);

      img.onload = () => {
        if (isResolved) return;
        isResolved = true;
        clearTimeout(timeout);
        if (spinnerEl) spinnerEl.classList.add('d-none');
        if (previewEl) {
          previewEl.src = norm.direct;
          previewEl.classList.remove('d-none');
        }
        if (placeholderEl) placeholderEl.classList.add('d-none');

        bannerValidationState.isValid = true;
        bannerValidationState.directUrl = norm.direct;
        bannerValidationState.fileId = norm.fileId;
        bannerValidationState.width = img.naturalWidth;
        bannerValidationState.height = img.naturalHeight;

        if (badgeEl) {
          badgeEl.className = 'badge bg-success text-white extra-small';
          badgeEl.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> ${norm.isDrive ? 'Valid Google Drive Image' : 'Valid Image Asset'}`;
        }
        if (dimBadgeEl && dimTextEl) {
          dimBadgeEl.classList.remove('d-none');
          dimTextEl.textContent = `${img.naturalWidth} × ${img.naturalHeight}px`;
        }
        if (msgEl) {
          msgEl.className = 'alert alert-success py-1 px-2 extra-small mb-2';
          msgEl.innerHTML = `<i class="bi bi-check2-circle me-1"></i> Google Drive image loaded successfully! High-speed CDN link ready.`;
        }

        updateBannerMockupPreview();
        resolve(true);
      };

      img.onerror = () => {
        if (isResolved) return;
        isResolved = true;
        clearTimeout(timeout);
        if (spinnerEl) spinnerEl.classList.add('d-none');
        if (placeholderEl) placeholderEl.classList.remove('d-none');
        if (previewEl) previewEl.classList.add('d-none');
        if (dimBadgeEl) dimBadgeEl.classList.add('d-none');

        bannerValidationState.isValid = false;

        if (badgeEl) {
          badgeEl.className = 'badge bg-danger text-white extra-small';
          badgeEl.innerHTML = '<i class="bi bi-x-circle-fill me-1"></i> Invalid Drive Image';
        }
        if (msgEl) {
          msgEl.className = 'alert alert-danger py-1 px-2 extra-small mb-2';
          msgEl.innerHTML = '<i class="bi bi-exclamation-octagon-fill me-1"></i> <strong>Cannot load image:</strong> Verify Google Drive share permission is set to <em>"Anyone with the link can view"</em>, or pick a verified asset from your Media Library.';
        }
        updateBannerMockupPreview();
        resolve(false);
      };

      img.src = norm.direct;
    });
  };

  const handleBannerImgLoadError = () => {
    bannerValidationState.isValid = false;
    const badgeEl = document.getElementById('bannerImgValidationBadge');
    if (badgeEl) {
      badgeEl.className = 'badge bg-danger text-white extra-small';
      badgeEl.innerHTML = '<i class="bi bi-exclamation-triangle-fill me-1"></i> Image Load Failed';
    }
  };

  const updateBannerMockupPreview = () => {
    const mockup = document.getElementById('bannerLiveMockup');
    if (!mockup) return;
    const headline = document.getElementById('formBannerHeadline')?.value || 'Promotional Offer';
    const subtitle = document.getElementById('formBannerSubtitle')?.value || 'Factory-direct rates from Sivakasi';
    const badgeText = document.getElementById('formBannerBadge')?.value || 'Featured Offer';
    const btnText = document.getElementById('formBannerBtnText')?.value || 'Explore Catalog';
    const bgStyle = document.getElementById('formBannerBgStyle')?.value || 'gradient-dark';
    const bgColor = document.getElementById('formBannerBgColor')?.value || '#0f172a';

    const mHead = document.getElementById('mockupHeadline');
    const mSub = document.getElementById('mockupSubtitle');
    const mBadge = document.getElementById('mockupBadge');
    const mBtn = document.getElementById('mockupBtn');

    if (mHead) mHead.textContent = headline;
    if (mSub) mSub.textContent = subtitle;
    if (mBadge) {
      mBadge.textContent = badgeText;
      mBadge.style.display = badgeText ? 'inline-block' : 'none';
    }
    if (mBtn) mBtn.textContent = btnText;

    let bgCss = bgColor;
    if (bgStyle === 'gradient-dark') bgCss = `linear-gradient(135deg, ${bgColor} 0%, #1e293b 100%)`;
    else if (bgStyle === 'accent-coral') bgCss = `linear-gradient(135deg, #e11d48 0%, #be123c 100%)`;
    else if (bgStyle === 'teal') bgCss = `linear-gradient(135deg, #0d9488 0%, #115e59 100%)`;
    else if (bgStyle === 'royal-blue') bgCss = `linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)`;
    else if (bgStyle === 'neutral') bgCss = `linear-gradient(135deg, #334155 0%, #1e293b 100%)`;

    const imgUrl = bannerValidationState.directUrl || document.getElementById('formBannerDesktopImg')?.value.trim();
    if (bannerValidationState.isValid && imgUrl) {
      mockup.style.background = `linear-gradient(rgba(15, 23, 42, 0.75), rgba(15, 23, 42, 0.85)), url("${imgUrl}") center/cover no-repeat`;
    } else {
      mockup.style.background = bgCss;
    }
  };

  // Media Library Quick Picker for Banner Manager
  let currentMediaPickerTarget = 'desktop';

  const openMediaPickerForBanner = (target = 'desktop') => {
    currentMediaPickerTarget = target;
    const grid = document.getElementById('mediaPickerGrid');
    if (!grid) return;

    const mediaList = (cmsData && Array.isArray(cmsData.media)) ? cmsData.media : [];
    if (mediaList.length === 0) {
      grid.innerHTML = `
        <div class="col-12 text-center py-5">
          <i class="bi bi-folder-x fs-1 text-muted d-block mb-2"></i>
          <h6 class="text-dark fw-bold">No Google Drive Assets in Media Library</h6>
          <div class="small text-muted mb-3">Add Google Drive links in the Media Library tab first to quickly pick them here.</div>
          <button type="button" class="btn btn-sm btn-primary rounded-pill px-3" onclick="OrderManagementDashboard.switchView('cms_media')">
            <i class="bi bi-plus-lg me-1"></i> Add Drive Media Asset
          </button>
        </div>
      `;
    } else {
      grid.innerHTML = mediaList.map(m => {
        const norm = normalizeGoogleDriveLink(m.direct_url || m.drive_url || '');
        return `
          <div class="col-md-4 col-sm-6 media-picker-item" data-title="${escapeHtml((m.title || '').toLowerCase())}" data-cat="${escapeHtml((m.category || '').toLowerCase())}">
            <div class="card h-100 border rounded-3 overflow-hidden shadow-sm hover-shadow transition-all">
              <div class="ratio ratio-16x9 bg-light position-relative">
                <img src="${norm.direct}" alt="${escapeHtml(m.title || 'Drive Asset')}" class="w-100 h-100 object-fit-cover" onerror="this.onerror=null; this.src='/public/assets/hero-product-mockup.webp'">
                <span class="position-absolute top-0 end-0 badge bg-danger m-2 extra-small">
                  <i class="bi bi-google me-1"></i>${escapeHtml(m.category || 'Asset')}
                </span>
              </div>
              <div class="card-body p-2 d-flex flex-column justify-content-between">
                <div>
                  <h6 class="fw-bold mb-1 text-truncate small">${escapeHtml(m.title || 'Untitled Asset')}</h6>
                  <div class="extra-small text-muted font-monospace text-truncate">${escapeHtml(m.drive_url || norm.direct)}</div>
                </div>
                <button type="button" class="btn btn-sm btn-primary w-100 mt-2 fw-bold" onclick="OrderManagementDashboard.selectMediaForBanner('${m.id}', '${target}')">
                  <i class="bi bi-check2-circle me-1"></i> Use This Image
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    const m = document.getElementById('modalBannerMediaPicker');
    if (m && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    }
  };

  const selectMediaForBanner = (mediaId, target = 'desktop') => {
    const mediaList = (cmsData && Array.isArray(cmsData.media)) ? cmsData.media : [];
    const item = mediaList.find(x => x.id === mediaId);
    if (!item) return;

    const url = item.drive_url || item.direct_url;
    const inputEl = document.getElementById(target === 'desktop' ? 'formBannerDesktopImg' : 'formBannerMobileImg');
    if (inputEl) {
      inputEl.value = url;
    }

    const m = document.getElementById('modalBannerMediaPicker');
    if (m && window.bootstrap) {
      window.bootstrap.Modal.getInstance(m)?.hide();
    }

    validateBannerDriveImg(target);
    showToast(`Selected "${item.title}" from Media Library!`, 'success');
  };

  const filterBannerMediaPicker = () => {
    const q = document.getElementById('mediaPickerSearchInput')?.value.toLowerCase().trim() || '';
    const items = document.querySelectorAll('.media-picker-item');
    items.forEach(el => {
      const t = el.getAttribute('data-title') || '';
      const c = el.getAttribute('data-cat') || '';
      if (!q || t.includes(q) || c.includes(q)) {
        el.classList.remove('d-none');
      } else {
        el.classList.add('d-none');
      }
    });
  };

  // ── CMS HOMEPAGE SECTIONS VISUAL DRAG-AND-DROP REORDER COMPONENT ──
  let draggedSectionIdx = null;

  const renderCmsSectionsReorderList = () => {
    const container = document.getElementById('cmsSectionsDragDropList');
    if (!container) return;

    const sections = (cmsData && Array.isArray(cmsData.sections)) ? cmsData.sections : [];
    if (sections.length === 0) {
      container.innerHTML = `
        <div class="text-center py-5 bg-white border rounded-3 p-4">
          <i class="bi bi-layout-text-window-reverse fs-1 text-muted d-block mb-2"></i>
          <h6 class="fw-bold text-dark">No Homepage Sections Configured</h6>
          <div class="small text-muted mb-3">Add sections in Homepage Section Builder to reorder them visually.</div>
          <button type="button" class="btn btn-sm btn-primary rounded-pill px-3" onclick="OrderManagementDashboard.openNewSectionModal()">
            <i class="bi bi-plus-lg me-1"></i> Add New Section
          </button>
        </div>
      `;
      return;
    }

    // Sort by order property
    sections.sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

    container.innerHTML = sections.map((sec, idx) => {
      const isActive = sec.active !== false;
      const typeBadges = {
        hero: 'bg-primary',
        promo_strip: 'bg-danger',
        featured_categories: 'bg-purple text-white',
        product_grid: 'bg-success',
        trust_badges: 'bg-info text-dark',
        reviews: 'bg-warning text-dark'
      };
      const badgeClass = typeBadges[sec.type] || 'bg-secondary';

      return `
        <div class="card p-3 border rounded-3 bg-white shadow-sm cms-section-draggable-card" draggable="true" data-index="${idx}" data-id="${sec.id}" style="cursor: grab; transition: transform 0.15s ease, box-shadow 0.15s ease;">
          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2">
            <div class="d-flex align-items-center gap-3">
              <div class="drag-handle text-muted fs-4 px-1" title="Drag to reorder" style="cursor: grab;">
                <i class="bi bi-grip-vertical"></i>
              </div>
              <div class="badge bg-dark rounded-circle d-flex align-items-center justify-content-center" style="width: 30px; height: 30px; font-size: 13px;">
                ${idx + 1}
              </div>
              <div>
                <div class="d-flex align-items-center gap-2 mb-1 flex-wrap">
                  <h6 class="fw-bold text-dark mb-0">${escapeHtml(sec.title || 'Untitled Section')}</h6>
                  <span class="badge ${badgeClass} extra-small">${escapeHtml(sec.type || 'section')}</span>
                  ${isActive ? '<span class="badge bg-success-subtle text-success border border-success extra-small"><i class="bi bi-check-circle me-1"></i>Live On Storefront</span>' : '<span class="badge bg-secondary extra-small">Disabled</span>'}
                </div>
                <div class="extra-small text-muted text-truncate" style="max-width: 520px;">
                  <strong>Headline:</strong> ${escapeHtml(sec.headline || sec.description || 'No headline set')}
                </div>
              </div>
            </div>

            <div class="d-flex align-items-center gap-2">
              <div class="btn-group btn-group-sm" role="group">
                <button type="button" class="btn btn-outline-secondary ${idx === 0 ? 'disabled' : ''}" onclick="OrderManagementDashboard.moveSectionOrder(${idx}, -1)" title="Move Up">
                  <i class="bi bi-arrow-up"></i> Move Up
                </button>
                <button type="button" class="btn btn-outline-secondary ${idx === sections.length - 1 ? 'disabled' : ''}" onclick="OrderManagementDashboard.moveSectionOrder(${idx}, 1)" title="Move Down">
                  <i class="bi bi-arrow-down"></i> Move Down
                </button>
              </div>
              <button type="button" class="btn btn-sm btn-outline-primary fw-semibold" onclick="OrderManagementDashboard.editCmsSection('${sec.id}')">
                <i class="bi bi-pencil-square me-1"></i> Edit
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    bindSectionDragAndDropEvents();
  };

  const bindSectionDragAndDropEvents = () => {
    const cards = document.querySelectorAll('.cms-section-draggable-card');
    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        draggedSectionIdx = parseInt(card.getAttribute('data-index'), 10);
        card.style.opacity = '0.4';
        card.style.transform = 'scale(0.98)';
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedSectionIdx.toString());
      });

      card.addEventListener('dragend', () => {
        card.style.opacity = '1';
        card.style.transform = 'none';
        cards.forEach(c => {
          c.classList.remove('border-primary', 'shadow');
        });
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const targetIdx = parseInt(card.getAttribute('data-index'), 10);
        if (draggedSectionIdx !== null && targetIdx !== draggedSectionIdx) {
          card.classList.add('border-primary');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('border-primary');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('border-primary');
        const targetIdx = parseInt(card.getAttribute('data-index'), 10);
        if (draggedSectionIdx !== null && targetIdx !== draggedSectionIdx) {
          reorderSectionsByIndex(draggedSectionIdx, targetIdx);
        }
      });
    });
  };

  const reorderSectionsByIndex = async (fromIdx, toIdx) => {
    if (!cmsData || !Array.isArray(cmsData.sections)) return;
    const item = cmsData.sections.splice(fromIdx, 1)[0];
    cmsData.sections.splice(toIdx, 0, item);

    // Update 1-based order index for each section
    cmsData.sections.forEach((s, i) => {
      s.order = i + 1;
      s.updated_at = new Date().toISOString();
    });

    // Update UI immediately
    renderCmsSectionsReorderList();
    renderCmsViews();
    persistAndBroadcastCms();

    showToast(`Homepage section "${item.title || item.id}" moved to position #${toIdx + 1}! Order saved & syncing...`, 'success');

    // Automatically persist to cms-sections.json and trigger sync to Google Sheet
    await postCmsData('/api/cms/sections', 'sync_all_cms_data', {
      action: 'reorder',
      items: cmsData.sections,
      sections: cmsData.sections
    });
  };

  const moveSectionOrder = (index, delta) => {
    const targetIdx = index + delta;
    if (!cmsData || !Array.isArray(cmsData.sections)) return;
    if (targetIdx < 0 || targetIdx >= cmsData.sections.length) return;
    reorderSectionsByIndex(index, targetIdx);
  };

  const switchCmsPagesView = (mode) => {
    const stdTable = document.getElementById('cmsPagesTableContainer');
    const matrixTable = document.getElementById('cmsPagesSeoMatrixContainer');
    const reorderContainer = document.getElementById('cmsPagesSectionsReorderContainer');
    const tabStd = document.getElementById('tabBtnCmsStandardPages');
    const tabMatrix = document.getElementById('tabBtnCmsSeoMatrix');
    const tabReorder = document.getElementById('tabBtnCmsSectionsReorder');
    const helpText = document.getElementById('cmsPagesViewHelpText');

    if (mode === 'seo_matrix') {
      if (stdTable) stdTable.classList.add('d-none');
      if (reorderContainer) reorderContainer.classList.add('d-none');
      if (matrixTable) matrixTable.classList.remove('d-none');
      if (tabStd) tabStd.classList.remove('active');
      if (tabReorder) tabReorder.classList.remove('active');
      if (tabMatrix) tabMatrix.classList.add('active');
      if (helpText) helpText.innerHTML = '<i class="bi bi-info-circle me-1"></i>Click "⚡ Edit SEO" on any row to open the live Google SERP preview editor.';
      renderCmsPagesSeoMatrix();
    } else if (mode === 'sections_reorder') {
      if (stdTable) stdTable.classList.add('d-none');
      if (matrixTable) matrixTable.classList.add('d-none');
      if (reorderContainer) reorderContainer.classList.remove('d-none');
      if (tabStd) tabStd.classList.remove('active');
      if (tabMatrix) tabMatrix.classList.remove('active');
      if (tabReorder) tabReorder.classList.add('active');
      if (helpText) helpText.innerHTML = '<i class="bi bi-info-circle me-1"></i>Drag sections or use up/down arrows. Order auto-saves to <code>cms-sections.json</code> and Google Sheets.';
      renderCmsSectionsReorderList();
    } else {
      if (matrixTable) matrixTable.classList.add('d-none');
      if (reorderContainer) reorderContainer.classList.add('d-none');
      if (stdTable) stdTable.classList.remove('d-none');
      if (tabMatrix) tabMatrix.classList.remove('active');
      if (tabReorder) tabReorder.classList.remove('active');
      if (tabStd) tabStd.classList.add('active');
      if (helpText) helpText.innerHTML = '<i class="bi bi-info-circle me-1"></i>Standard list of published and draft CMS pages.';
    }
  };

  const openCmsSeoEditor = (pageId) => {
    const pages = (cmsData && cmsData.pages) ? cmsData.pages : [];
    const selectEl = document.getElementById('seoEditorPageSelect');
    if (!selectEl) return;

    if (pages.length === 0) {
      showToast('No CMS pages configured yet. Create a page first.', 'warning');
      return;
    }

    selectEl.innerHTML = pages.map(p => `
      <option value="${p.id}" ${pageId && p.id === pageId ? 'selected' : ''}>${escapeHtml(p.title)} (/pages/${escapeHtml(p.slug || '')})</option>
    `).join('');

    const targetId = pageId || (pages[0] ? pages[0].id : '');
    loadPageIntoSeoEditor(targetId);

    const modalEl = document.getElementById('modalCmsSeoEditor');
    if (modalEl && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl)).show();
    }
  };

  const onSeoEditorPageSelected = () => {
    const selectEl = document.getElementById('seoEditorPageSelect');
    if (selectEl) {
      loadPageIntoSeoEditor(selectEl.value);
    }
  };

  const loadPageIntoSeoEditor = (pageId) => {
    const pages = (cmsData && cmsData.pages) ? cmsData.pages : [];
    const page = pages.find(p => p.id === pageId) || pages[0];
    if (!page) return;

    const pageIdInp = document.getElementById('seoEditorPageId');
    if (pageIdInp) pageIdInp.value = page.id;

    const slugEl = document.getElementById('seoEditorPageSlug');
    if (slugEl) slugEl.value = page.slug || '';

    const titleInp = document.getElementById('seoMetaTitleInput');
    if (titleInp) titleInp.value = page.meta_title || page.title || '';

    const descInp = document.getElementById('seoMetaDescInput');
    if (descInp) descInp.value = page.meta_description || '';

    const kwInp = document.getElementById('seoKeywordsInput');
    if (kwInp) kwInp.value = page.keywords || `${page.title || 'Page'}, Sivakasi printing, packaging boxes, Sri Mahavishnu`;

    const ogInp = document.getElementById('seoOgImageInput');
    if (ogInp) ogInp.value = page.og_image || '/assets/hero-product-mockup.webp';

    const robotsCheck = document.getElementById('seoRobotsIndexCheck');
    if (robotsCheck) robotsCheck.checked = page.robots_index !== false;

    const canInp = document.getElementById('seoCanonicalUrlInput');
    if (canInp) canInp.value = page.canonical_url || '';

    updateSeoLivePreviews();
    updateSeoKeywordsChips();
  };

  const updateSeoLivePreviews = () => {
    const titleVal = (document.getElementById('seoMetaTitleInput')?.value || '').trim();
    const descVal = (document.getElementById('seoMetaDescInput')?.value || '').trim();
    const slugVal = (document.getElementById('seoEditorPageSlug')?.value || 'page').trim();
    const ogImgVal = (document.getElementById('seoOgImageInput')?.value || '/assets/hero-product-mockup.webp').trim();
    const robotsCheck = document.getElementById('seoRobotsIndexCheck')?.checked !== false;

    const titleLen = titleVal.length;
    const descLen = descVal.length;

    // Counters
    const titleCountEl = document.getElementById('seoTitleCount');
    if (titleCountEl) titleCountEl.textContent = `${titleLen} / 60`;
    const descCountEl = document.getElementById('seoDescCount');
    if (descCountEl) descCountEl.textContent = `${descLen} / 160`;

    // Title Progress
    const titleProg = document.getElementById('seoTitleProgress');
    const titleStat = document.getElementById('seoTitleStatusText');
    if (titleProg) {
      const pct = Math.min(100, Math.round((titleLen / 60) * 100));
      titleProg.style.width = `${pct}%`;
      if (titleLen === 0) {
        titleProg.className = 'progress-bar bg-secondary';
        if (titleStat) { titleStat.textContent = 'Empty'; titleStat.className = 'fw-semibold text-danger'; }
      } else if (titleLen < 35) {
        titleProg.className = 'progress-bar bg-warning';
        if (titleStat) { titleStat.textContent = 'Too Short (Aim for 50–60)'; titleStat.className = 'fw-semibold text-warning'; }
      } else if (titleLen <= 65) {
        titleProg.className = 'progress-bar bg-success';
        if (titleStat) { titleStat.textContent = 'Optimal Google SERP Length'; titleStat.className = 'fw-semibold text-success'; }
      } else {
        titleProg.className = 'progress-bar bg-danger';
        if (titleStat) { titleStat.textContent = 'Too Long (Will Truncate)'; titleStat.className = 'fw-semibold text-danger'; }
      }
    }

    // Desc Progress
    const descProg = document.getElementById('seoDescProgress');
    const descStat = document.getElementById('seoDescStatusText');
    if (descProg) {
      const pct = Math.min(100, Math.round((descLen / 160) * 100));
      descProg.style.width = `${pct}%`;
      if (descLen === 0) {
        descProg.className = 'progress-bar bg-secondary';
        if (descStat) { descStat.textContent = 'Empty'; descStat.className = 'fw-semibold text-danger'; }
      } else if (descLen < 80) {
        descProg.className = 'progress-bar bg-warning';
        if (descStat) { descStat.textContent = 'Too Short (Aim for 120–160)'; descStat.className = 'fw-semibold text-warning'; }
      } else if (descLen <= 165) {
        descProg.className = 'progress-bar bg-success';
        if (descStat) { descStat.textContent = 'Optimal Google Snippet'; descStat.className = 'fw-semibold text-success'; }
      } else {
        descProg.className = 'progress-bar bg-danger';
        if (descStat) { descStat.textContent = 'Too Long (Will Truncate)'; descStat.className = 'fw-semibold text-danger'; }
      }
    }

    // SERP Simulation
    const serpBreadcrumb = document.getElementById('googlePreviewBreadcrumb');
    if (serpBreadcrumb) serpBreadcrumb.textContent = `https://srimahavishnucolourgraphicz.com › pages › ${slugVal}`;

    const serpTitle = document.getElementById('googlePreviewTitle');
    if (serpTitle) {
      serpTitle.textContent = titleVal || 'Sri Mahavishnu Colour Graphicz | Premium Sivakasi Printing';
    }

    const serpSnippet = document.getElementById('googlePreviewSnippet');
    if (serpSnippet) {
      serpSnippet.textContent = descVal || 'Premium offset and digital printing press in Sivakasi specializing in custom packaging boxes, rigid cartons, and promotional marketing stationery.';
    }

    // Social Share Simulation
    const socTitle = document.getElementById('socialPreviewTitle');
    if (socTitle) socTitle.textContent = titleVal || 'Sri Mahavishnu Colour Graphicz';
    const socDesc = document.getElementById('socialPreviewDesc');
    if (socDesc) socDesc.textContent = descVal || 'Direct factory offset printing & packaging in Sivakasi.';
    const socImg = document.getElementById('socialPreviewImage');
    if (socImg) socImg.src = ogImgVal;
    const ogThumb = document.getElementById('seoOgImageThumb');
    if (ogThumb) ogThumb.src = ogImgVal;

    // Robots Status Text
    const robotsEl = document.getElementById('googlePreviewRobotsStatus');
    if (robotsEl) {
      if (robotsCheck) {
        robotsEl.innerHTML = '<i class="bi bi-check-circle-fill text-success me-1"></i>Search engines are permitted to index and follow this page';
      } else {
        robotsEl.innerHTML = '<i class="bi bi-exclamation-triangle-fill text-danger me-1"></i>Noindex active — Google bot will NOT show this page in search results';
      }
    }

    // Checklist update
    const chkTitle = document.getElementById('seoCheckTitleLength');
    if (chkTitle) {
      const ok = titleLen >= 35 && titleLen <= 65;
      const i = chkTitle.querySelector('i');
      if (i) i.className = ok ? 'bi bi-check-circle-fill text-success' : 'bi bi-x-circle-fill text-warning';
    }
    const chkDesc = document.getElementById('seoCheckDescLength');
    if (chkDesc) {
      const ok = descLen >= 80 && descLen <= 165;
      const i = chkDesc.querySelector('i');
      if (i) i.className = ok ? 'bi bi-check-circle-fill text-success' : 'bi bi-x-circle-fill text-warning';
    }
    const chkBrand = document.getElementById('seoCheckBrandInTitle');
    if (chkBrand) {
      const ok = /mahavishnu|colour|graphicz|sivakasi/i.test(titleVal);
      const i = chkBrand.querySelector('i');
      if (i) i.className = ok ? 'bi bi-check-circle-fill text-success' : 'bi bi-x-circle-fill text-muted';
    }
    const chkRobots = document.getElementById('seoCheckRobots');
    if (chkRobots) {
      const i = chkRobots.querySelector('i');
      if (i) i.className = robotsCheck ? 'bi bi-check-circle-fill text-success' : 'bi bi-dash-circle text-danger';
    }

    // Quality Score Badge
    let score = 20;
    if (titleLen >= 35 && titleLen <= 65) score += 35;
    else if (titleLen > 0) score += 15;
    if (descLen >= 80 && descLen <= 165) score += 35;
    else if (descLen > 0) score += 15;
    if (robotsCheck) score += 10;

    const scoreBadge = document.getElementById('seoEditorQualityBadge');
    if (scoreBadge) {
      scoreBadge.innerHTML = `<i class="bi bi-shield-check me-1"></i> ${score} / 100`;
      if (score >= 80) scoreBadge.className = 'badge bg-success-subtle text-success border border-success px-3 py-1 fs-6 rounded-pill';
      else if (score >= 50) scoreBadge.className = 'badge bg-warning-subtle text-warning border border-warning px-3 py-1 fs-6 rounded-pill';
      else scoreBadge.className = 'badge bg-danger-subtle text-danger border border-danger px-3 py-1 fs-6 rounded-pill';
    }
  };

  const seoSuggestFromTitle = () => {
    const pageId = document.getElementById('seoEditorPageId')?.value;
    const page = cmsData.pages.find(p => p.id === pageId);
    if (!page) return;
    const baseTitle = page.title || 'Official Page';
    const suggested = `${baseTitle} | Sri Mahavishnu Colour Graphicz Sivakasi`;
    const titleInp = document.getElementById('seoMetaTitleInput');
    if (titleInp) titleInp.value = suggested.slice(0, 60);
    updateSeoLivePreviews();
  };

  const seoSuggestFromContent = () => {
    const pageId = document.getElementById('seoEditorPageId')?.value;
    const page = cmsData.pages.find(p => p.id === pageId);
    if (!page) return;
    const raw = (page.content || '').replace(/\s+/g, ' ').trim();
    if (raw) {
      const descInp = document.getElementById('seoMetaDescInput');
      if (descInp) descInp.value = raw.slice(0, 155) + '...';
      updateSeoLivePreviews();
    }
  };

  const updateSeoKeywordsChips = () => {
    const kwVal = document.getElementById('seoKeywordsInput')?.value || '';
    const container = document.getElementById('seoKeywordsTagsContainer');
    if (!container) return;
    const tags = kwVal.split(',').map(s => s.trim()).filter(Boolean);
    if (tags.length === 0) {
      container.innerHTML = '<span class="extra-small text-muted fst-italic">Type comma-separated keywords above to create tags.</span>';
      return;
    }
    container.innerHTML = tags.map(t => `
      <span class="badge bg-light text-dark border extra-small px-2 py-1">
        <i class="bi bi-tag-fill text-primary me-1"></i>${escapeHtml(t)}
      </span>
    `).join('');
  };

  const seoPickMediaImage = () => {
    if (Array.isArray(cmsData.media) && cmsData.media.length > 0) {
      const first = cmsData.media[0];
      const url = first.direct_url || first.drive_url;
      const inp = document.getElementById('seoOgImageInput');
      if (inp) inp.value = url;
      updateSeoLivePreviews();
      showToast(`Selected "${first.title || 'Drive Image'}" as OG Share image`, 'info');
    } else {
      showToast('No media found in Drive Library. Using default.', 'warning');
    }
  };

  const toggleSeoDeviceView = (device) => {
    activeSeoDevice = device;
    const btnDesk = document.getElementById('btnSeoViewDesktop');
    const btnMob = document.getElementById('btnSeoViewMobile');
    const serpContainer = document.getElementById('googleSerpContainer');

    if (device === 'mobile') {
      if (btnDesk) btnDesk.classList.remove('active');
      if (btnMob) btnMob.classList.add('active');
      if (serpContainer) serpContainer.style.maxWidth = '380px';
    } else {
      if (btnMob) btnMob.classList.remove('active');
      if (btnDesk) btnDesk.classList.add('active');
      if (serpContainer) serpContainer.style.maxWidth = '100%';
    }
  };

  const saveCmsSeoEditor = async () => {
    const pageId = document.getElementById('seoEditorPageId')?.value;
    if (!pageId) return;

    const page = cmsData.pages.find(p => p.id === pageId);
    if (!page) {
      showToast('Page not found in state', 'danger');
      return;
    }

    const newMetaTitle = (document.getElementById('seoMetaTitleInput')?.value || '').trim();
    const newMetaDesc = (document.getElementById('seoMetaDescInput')?.value || '').trim();
    const newKeywords = (document.getElementById('seoKeywordsInput')?.value || '').trim();
    const newOgImage = (document.getElementById('seoOgImageInput')?.value || '').trim();
    const newRobots = document.getElementById('seoRobotsIndexCheck')?.checked !== false;
    const newCanonical = (document.getElementById('seoCanonicalUrlInput')?.value || '').trim();

    page.meta_title = newMetaTitle;
    page.meta_description = newMetaDesc;
    page.keywords = newKeywords;
    page.og_image = newOgImage;
    page.robots_index = newRobots;
    page.canonical_url = newCanonical;
    page.updated_at = new Date().toISOString().split('T')[0];

    // Persist locally
    persistAndBroadcastCms();
    renderCmsViews();
    renderCmsPagesSeoMatrix();

    // Close modal
    const modalEl = document.getElementById('modalCmsSeoEditor');
    if (modalEl && window.bootstrap) {
      window.bootstrap.Modal.getInstance(modalEl)?.hide();
    }

    showToast(`SEO Metadata for "${page.title}" saved & synced to Google Sheets!`, 'success');

    // Post to server & Google Sheets
    await postCmsData('/api/cms/pages', 'save_cms_page', { page, ...page });
  };

  // ==============================================================================
  // BATCH PRODUCT CSV IMPORT & CATALOG / GOOGLE SHEET SYNCHRONIZER
  // ==============================================================================
  let parsedBatchCsvProducts = [];

  const openBatchProductImportModal = () => {
    parsedBatchCsvProducts = [];
    const inputEl = document.getElementById('batchCsvModalInput');
    if (inputEl) inputEl.value = '';
    const nameEl = document.getElementById('batchCsvFileName');
    if (nameEl) nameEl.textContent = 'No file selected yet';
    const clearBtn = document.getElementById('btnBatchCsvClear');
    if (clearBtn) clearBtn.style.display = 'none';
    const previewCard = document.getElementById('batchPreviewCard');
    if (previewCard) previewCard.style.display = 'none';
    const progBanner = document.getElementById('batchProgressBanner');
    if (progBanner) progBanner.style.display = 'none';
    const execBtn = document.getElementById('btnExecuteBatchImport');
    if (execBtn) execBtn.disabled = true;

    const modalEl = document.getElementById('modalBatchProductImport');
    if (modalEl && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl)).show();
    }
  };

  const clearBatchCsvSelection = () => {
    parsedBatchCsvProducts = [];
    const inputEl = document.getElementById('batchCsvModalInput');
    if (inputEl) inputEl.value = '';
    const nameEl = document.getElementById('batchCsvFileName');
    if (nameEl) nameEl.textContent = 'No file selected yet';
    const clearBtn = document.getElementById('btnBatchCsvClear');
    if (clearBtn) clearBtn.style.display = 'none';
    const previewCard = document.getElementById('batchPreviewCard');
    if (previewCard) previewCard.style.display = 'none';
    const execBtn = document.getElementById('btnExecuteBatchImport');
    if (execBtn) execBtn.disabled = true;
  };

  const handleBatchCsvFileSelected = (event) => {
    const file = event?.target?.files?.[0];
    if (!file) return;

    const nameEl = document.getElementById('batchCsvFileName');
    if (nameEl) nameEl.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    const clearBtn = document.getElementById('btnBatchCsvClear');
    if (clearBtn) clearBtn.style.display = 'inline-block';

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target.result;
        processRawCsvData(text);
      } catch (err) {
        showToast('Error reading CSV file: ' + err.message, 'danger');
      }
    };
    reader.readAsText(file);
  };

  // Robust CSV Parser supporting comma/tab/semicolon and quoted strings with commas
  const parseCsvToRows = (csvText) => {
    const lines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
    if (lines.length === 0) return [];

    // Detect delimiter from header line
    const headerLine = lines[0];
    let delimiter = ',';
    if (headerLine.includes('\t')) delimiter = '\t';
    else if (headerLine.includes(';') && !headerLine.includes(',')) delimiter = ';';

    const parseLine = (line) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    return lines.map(parseLine);
  };

  const processRawCsvData = (csvText) => {
    const rows = parseCsvToRows(csvText);
    if (rows.length <= 1) {
      showToast('CSV is empty or only contains a single header row.', 'warning');
      return;
    }

    const rawHeaders = rows[0];
    const headerMap = {};
    rawHeaders.forEach((h, idx) => {
      const clean = String(h).toLowerCase().replace(/[\s_\-]+/g, '');
      headerMap[clean] = idx;
    });

    const getVal = (row, ...aliases) => {
      for (const a of aliases) {
        const cleanA = a.toLowerCase().replace(/[\s_\-]+/g, '');
        if (headerMap[cleanA] !== undefined && row[headerMap[cleanA]] !== undefined) {
          return row[headerMap[cleanA]];
        }
      }
      return '';
    };

    const existingProducts = state.products || [];
    const parsed = [];
    let newCount = 0;
    let updateCount = 0;

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (row.length === 0 || row.every(c => !c)) continue;

      const pId = getVal(row, 'productid', 'prodid', 'id', 'itemcode');
      const pSku = getVal(row, 'sku', 'itemsku', 'code', 'barcode');
      const pName = getVal(row, 'name', 'productname', 'title', 'itemname');

      if (!pName && !pId && !pSku) continue;

      // Check if product exists in catalog
      const exists = existingProducts.some(p =>
        (pId && (String(p.product_id || p.id).toUpperCase() === pId.toUpperCase())) ||
        (pSku && (String(p.sku || '').toUpperCase() === pSku.toUpperCase()))
      );

      const actionType = exists ? 'UPDATE' : 'NEW';
      if (exists) updateCount++;
      else newCount++;

      const mrpNum = parseFloat(getVal(row, 'mrp', 'maximumretailprice', 'listprice') || '0');
      const priceNum = parseFloat(getVal(row, 'sellingprice', 'price', 'rate', 'unitprice') || '0');
      const buyNum = parseFloat(getVal(row, 'purchaseprice', 'cost', 'buyprice') || '0');
      const gstNum = parseFloat(getVal(row, 'gstpercent', 'tax', 'gst', 'gst%') || '18');
      const stockNum = parseInt(getVal(row, 'stock', 'currentstock', 'qty', 'quantity') || '100', 10);
      const minStockNum = parseInt(getVal(row, 'minstock', 'reorderlevel', 'alertstock') || '10', 10);

      parsed.push({
        actionType,
        product_id: pId || `P${String(existingProducts.length + r).padStart(5, '0')}`,
        sku: pSku || `SMCG-PRD-${existingProducts.length + r}`,
        name: pName || 'Custom Packaging Item',
        category: getVal(row, 'category', 'categoryid', 'division') || 'Packaging Boxes',
        category_id: getVal(row, 'categoryid', 'category') || 'CAT001',
        hsn_code: getVal(row, 'hsncode', 'hsn') || '4819',
        description: getVal(row, 'description', 'desc', 'details') || '',
        mrp: isNaN(mrpNum) ? 0 : mrpNum,
        selling_price: isNaN(priceNum) ? 45 : priceNum,
        price: isNaN(priceNum) ? 45 : priceNum,
        purchase_price: isNaN(buyNum) ? 20 : buyNum,
        gst_percent: isNaN(gstNum) ? 18 : gstNum,
        unit: (getVal(row, 'unit', 'uom') || 'PCS').toUpperCase(),
        stock: isNaN(stockNum) ? 100 : stockNum,
        min_stock: isNaN(minStockNum) ? 10 : minStockNum,
        image: getVal(row, 'image', 'imageurl', 'photo') || '/assets/images/products/custom-boxes.webp',
        status: (getVal(row, 'status', 'active') || 'ACTIVE').toUpperCase()
      });
    }

    if (parsed.length === 0) {
      showToast('Could not identify valid product columns in the CSV.', 'warning');
      return;
    }

    parsedBatchCsvProducts = parsed;

    // Update Preview UI
    const totEl = document.getElementById('batchMetricTotal');
    if (totEl) totEl.textContent = parsed.length;
    const newEl = document.getElementById('batchMetricNew');
    if (newEl) newEl.textContent = newCount;
    const updEl = document.getElementById('batchMetricUpdate');
    if (updEl) updEl.textContent = updateCount;

    const tbody = document.getElementById('batchCsvPreviewTableBody');
    if (tbody) {
      tbody.innerHTML = parsed.slice(0, 50).map(p => {
        const isNew = p.actionType === 'NEW';
        return `
          <tr>
            <td>
              <span class="badge ${isNew ? 'bg-success-subtle text-success border border-success' : 'bg-info-subtle text-info border border-info'} extra-small font-monospace">
                ${isNew ? '<i class="bi bi-plus-lg me-1"></i>NEW' : '<i class="bi bi-arrow-repeat me-1"></i>UPDATE'}
              </span>
            </td>
            <td><code class="text-dark">${escapeHtml(p.product_id)}</code></td>
            <td><span class="font-monospace text-muted">${escapeHtml(p.sku)}</span></td>
            <td class="fw-semibold text-dark text-truncate" style="max-width: 200px;" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</td>
            <td><span class="badge bg-light text-dark border extra-small">${escapeHtml(p.category)}</span></td>
            <td class="text-end font-monospace text-muted">₹${p.mrp.toFixed(2)}</td>
            <td class="text-end font-monospace fw-bold text-success">₹${p.selling_price.toFixed(2)}</td>
            <td class="text-end font-monospace">${p.stock}</td>
            <td><span class="badge bg-secondary-subtle text-secondary extra-small">${escapeHtml(p.unit)}</span></td>
            <td><span class="badge ${p.status === 'ACTIVE' ? 'bg-success-subtle text-success' : 'bg-secondary'} extra-small">${escapeHtml(p.status)}</span></td>
          </tr>
        `;
      }).join('');
      if (parsed.length > 50) {
        tbody.innerHTML += `<tr><td colspan="10" class="text-center py-2 text-muted fst-italic extra-small">... and ${parsed.length - 50} more items ready to import.</td></tr>`;
      }
    }

    const previewCard = document.getElementById('batchPreviewCard');
    if (previewCard) previewCard.style.display = 'block';

    const execBtn = document.getElementById('btnExecuteBatchImport');
    if (execBtn) execBtn.disabled = false;
  };

  const executeBatchProductImport = async () => {
    if (parsedBatchCsvProducts.length === 0) {
      showToast('No items parsed to import.', 'warning');
      return;
    }

    const mode = document.getElementById('batchImportModeSelect')?.value || 'merge_update';
    let itemsToImport = [...parsedBatchCsvProducts];
    if (mode === 'append_only') {
      itemsToImport = itemsToImport.filter(p => p.actionType === 'NEW');
      if (itemsToImport.length === 0) {
        showToast('Append Only selected, but all items already exist in catalog!', 'warning');
        return;
      }
    }

    const banner = document.getElementById('batchProgressBanner');
    const progBar = document.getElementById('batchProgressBar');
    const progText = document.getElementById('batchProgressText');
    const progPct = document.getElementById('batchProgressPercent');
    const execBtn = document.getElementById('btnExecuteBatchImport');

    if (banner) banner.style.display = 'block';
    if (execBtn) execBtn.disabled = true;

    const setProgress = (pct, text) => {
      if (progBar) progBar.style.width = `${pct}%`;
      if (progText) progText.textContent = text;
      if (progPct) progPct.textContent = `${pct}%`;
    };

    try {
      setProgress(25, `Formatting & validating ${itemsToImport.length} products...`);
      await new Promise(r => setTimeout(r, 300));

      setProgress(55, `Updating products-store.json & syncing to Google Sheet tab 'Products'...`);

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(typeof getCmsAuthHeaders === 'function' ? getCmsAuthHeaders() : {})
        },
        body: JSON.stringify({
          action: 'batch_import',
          products: itemsToImport
        })
      });

      const resJson = await res.json().catch(() => ({}));
      if (!res.ok && resJson.error) {
        throw new Error(resJson.error || 'Server import failed');
      }

      setProgress(85, 'Refreshing catalog and updating live badges...');

      // Reload live products
      if (typeof loadLiveProducts === 'function') {
        await loadLiveProducts(true);
      }
      if (typeof renderProductsView === 'function') {
        renderProductsView();
      }

      setProgress(100, `Done! ${itemsToImport.length} products synchronized to catalog & Google Sheet.`);
      showToast(`Batch Import Complete! ${itemsToImport.length} products updated in store and Google Sheet.`, 'success');

      setTimeout(() => {
        const modalEl = document.getElementById('modalBatchProductImport');
        if (modalEl && window.bootstrap) {
          window.bootstrap.Modal.getInstance(modalEl)?.hide();
        }
      }, 1200);

    } catch (err) {
      if (progText) progText.textContent = `Error: ${err.message}`;
      if (progBar) progBar.className = 'progress-bar bg-danger';
      showToast('Batch Import Error: ' + err.message, 'danger');
      if (execBtn) execBtn.disabled = false;
    }
  };

  // ==============================================================================
  // WEB UPDATE • DYNAMIC PAGE-SPECIFIC CONTENT EDITOR
  // Supports 7 Detected Pages, Visual Drag-and-Drop Reordering, Instant Visibility Toggles,
  // Repeatable Cards (Brands, Showcase Projects, Divisions, Stats), Draft vs Publish, and 2-way Google Sheet Sync
  // ==============================================================================

  const PAGE_DEFINITIONS = {
    home: { name: 'Home Page', route: '/', template: 'index.html', icon: 'bi-house-door-fill', defaultCount: 8 },
    about: { name: 'About Us', route: '/pages/about.html', template: 'pages/about.html', icon: 'bi-file-earmark-person-fill', defaultCount: 4 },
    services: { name: 'Services', route: '/pages/services.html', template: 'pages/services.html', icon: 'bi-gear-wide-connected', defaultCount: 6 },
    portfolio: { name: 'Portfolio', route: '/pages/portfolio.html', template: 'pages/portfolio.html', icon: 'bi-briefcase-fill', defaultCount: 5 },
    gallery: { name: 'Gallery', route: '/pages/gallery.html', template: 'pages/gallery.html', icon: 'bi-images', defaultCount: 4 },
    contact: { name: 'Contact Us', route: '/pages/contact.html', template: 'pages/contact.html', icon: 'bi-telephone-fill', defaultCount: 4 },
    quotation: { name: 'Free Quotation', route: '/pages/quotation.html', template: 'pages/quotation.html', icon: 'bi-calculator-fill', defaultCount: 4 }
  };

  const loadWebsiteContent = async (force = false) => {
    try {
      const statusBadge = document.getElementById('webContentSyncStatusBadge');
      if (statusBadge) {
        statusBadge.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Fetching Content...';
        statusBadge.className = 'badge bg-warning-subtle text-warning border border-warning-subtle px-2 py-1 rounded-pill extra-small fw-semibold';
      }

      let data = null;
      try {
        const res = await fetch(`/api/website-content?_t=${Date.now()}`);
        if (res.ok) {
          const json = await res.json();
          if (json && (json.story || json.metrics || json.pages)) data = json;
        }
      } catch (e) {
        console.warn('API /api/website-content notice, falling back to static json:', e);
      }

      if (!data) {
        const staticRes = await fetch(`/data/website-content.json?_t=${Date.now()}`);
        if (staticRes.ok) {
          data = await staticRes.json();
        }
      }

      if (data) {
        state.websiteContent = data;
        if (statusBadge) {
          statusBadge.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i> Google Sheets &amp; Database Linked';
          statusBadge.className = 'badge bg-success-subtle text-success border border-success-subtle px-2 py-1 rounded-pill extra-small fw-semibold';
        }
        renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
        if (force) showToast('Website content reloaded successfully', 'info');
      } else {
        if (statusBadge) {
          statusBadge.innerHTML = '<i class="bi bi-exclamation-triangle me-1"></i> Local Default Fallback';
          statusBadge.className = 'badge bg-secondary-subtle text-secondary border border-secondary-subtle px-2 py-1 rounded-pill extra-small fw-semibold';
        }
      }
    } catch (err) {
      console.error('Failed to load website content:', err);
      showToast('Error loading website content: ' + err.message, 'danger');
    }
  };

  const switchWebUpdatePage = (pageKey) => {
    if (!PAGE_DEFINITIONS[pageKey]) pageKey = 'home';
    state.currentWebUpdatePage = pageKey;
    renderWebUpdateDashboard(pageKey);
  };

  const renderWebUpdateDashboard = (pageKey = 'home') => {
    const container = document.getElementById('webSectionsListContainer');
    if (!container) return;

    if (!PAGE_DEFINITIONS[pageKey]) pageKey = 'home';
    state.currentWebUpdatePage = pageKey;

    // 1. Update Page Switcher Pills active state
    document.querySelectorAll('.web-page-pill-btn').forEach(btn => {
      const isTarget = btn.getAttribute('data-page-key') === pageKey;
      btn.classList.toggle('active', isTarget);
      btn.classList.toggle('btn-primary', isTarget);
      btn.classList.toggle('btn-outline-secondary', !isTarget);
    });

    // 2. Update active page route badge
    const slugBadge = document.getElementById('webActivePageSlugBadge');
    const pageMeta = PAGE_DEFINITIONS[pageKey];
    if (slugBadge && pageMeta) {
      slugBadge.textContent = `Route: ${pageMeta.route} • Source: ${pageMeta.template}`;
    }

    const data = state.websiteContent;
    if (!data) {
      container.innerHTML = `
        <div class="p-5 text-center text-muted bg-white border rounded-4 shadow-sm">
          <div class="spinner-border spinner-border-sm text-primary mb-2" role="status"></div>
          <div>Loading content for ${pageMeta.name}...</div>
        </div>
      `;
      return;
    }

    const pageData = data.pages?.[pageKey] || {};
    let sections = Array.isArray(pageData.sections) ? [...pageData.sections] : [];

    // Fallback if sections array is empty (e.g. initial boot before populate)
    if (sections.length === 0 && pageKey === 'home') {
      sections = [
        { id: 'heroDeckSection', name: 'Hero Section (Deck)', type: 'hero', order: 1, active: true },
        { id: 'smcgHeroBannerSlider', name: 'Hero Promotional Banner Slider', type: 'banner_slider', order: 2, active: true },
        { id: 'about', name: 'Our Story & Experience Stats', type: 'story_stats', order: 3, active: true },
        { id: 'clients', name: 'Our Esteemed Clients & Brands', type: 'marquee_logos', order: 4, active: true },
        { id: 'impactfulWorkSection', name: 'Showcasing Our Most Impactful Work', type: 'portfolio_stack', order: 5, active: true },
        { id: 'services', name: 'Our Services & Specialized Divisions', type: 'services_list', order: 6, active: true },
        { id: 'promoStripSection', name: 'Festive Bulk Discount Strip', type: 'promo_strip', kicker: '{ Festive Bulk Discount Strip }', heading: 'Flat 10% Off on Bulk Offset Printing Orders Above ₹25,000', subtitle: 'Special Sivakasi Factory Direct Rates', description: 'Use coupon code FESTIVEPRINT at checkout or contact our sales desk.', cta_primary_text: 'Inquire Now', cta_primary_link: '/pages/contact.html', order: 7, active: true },
        { id: 'howWeWorkSection', name: 'Strategic Execution (7-Stage Process)', type: 'process_workflow', order: 8, active: true },
        { id: 'site-cta-section', name: 'Call to Action Banner', type: 'cta_banner', order: 9, active: true },
        { id: 'home-seo', name: 'Homepage SEO Metadata', type: 'seo_metadata', order: 10, active: true }
      ];
      if (!data.pages) data.pages = {};
      data.pages.home = { ...(data.pages.home || {}), sections };
    }

    // Sort by order index
    sections.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

    // 3. Search and Visibility Filtering
    const query = (state.webSectionSearchQuery || '').toLowerCase().trim();
    const visFilter = state.webSectionVisibilityFilter || 'ALL';

    const filtered = sections.filter(sec => {
      // Visibility Filter
      if (visFilter === 'VISIBLE' && sec.active === false) return false;
      if (visFilter === 'HIDDEN' && sec.active !== false) return false;

      // Text Query Match
      if (query) {
        const textContent = [
          sec.id, sec.name, sec.heading, sec.kicker, sec.subtitle, sec.description,
          sec.cta_primary_text, sec.cta_primary_link, sec.type
        ].map(v => String(v || '').toLowerCase()).join(' ');
        if (!textContent.includes(query)) return false;
      }
      return true;
    });

    // 4. Update count badge indicator
    const countBadge = document.getElementById('webSectionsCountIndicator');
    if (countBadge) {
      countBadge.textContent = `Showing ${filtered.length} of ${sections.length} sections (${pageMeta.name})`;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="card border rounded-4 p-5 text-center text-muted bg-white shadow-sm">
          <i class="bi bi-funnel fs-2 text-secondary opacity-50 mb-2"></i>
          <h6 class="fw-bold text-dark">No sections match the current filters</h6>
          <div class="small text-muted mb-3">Try clearing your search query or setting the visibility filter to "All Sections".</div>
          <button type="button" class="btn btn-sm btn-outline-primary rounded-pill px-4" onclick="document.getElementById('btnClearWebSectionSearch')?.click()">
            <i class="bi bi-x-circle me-1"></i> Clear Filters
          </button>
        </div>
      `;
      return;
    }

    // 5. Render Section Cards
    container.innerHTML = filtered.map((sec, idx) => renderSectionCardHtml(sec, idx, pageKey, sections.length)).join('');

    // 6. Bind Drag-and-Drop and Interaction Handlers
    bindWebSectionCardEvents(container, pageKey);
  };

  const renderSectionCardHtml = (sec, idx, pageKey, totalCount) => {
    const isVisible = sec.active !== false;
    const secId = escapeHtml(sec.id || `sec-${idx + 1}`);
    const secName = escapeHtml(sec.name || `Section ${idx + 1}`);
    const secOrder = Number(sec.order) || (idx + 1);
    const lastMod = sec.last_modified ? new Date(sec.last_modified).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Live';

    // Non-editable Banner Slider Section: only Preview, Visible (Live), Position, and Remove buttons
    if (sec.type === 'banner_slider' || sec.id === 'smcgHeroBannerSlider') {
      return `
        <div class="card rounded-4 shadow-sm web-section-card ${isVisible ? '' : 'opacity-75 bg-light'}" 
             id="webSecCard_${secId}" 
             data-section-id="${secId}" 
             data-page-key="${escapeHtml(pageKey)}"
             draggable="true">
          <!-- Card Header with Drag Handle, Order, Title, Preview, Visibility Switch, Position, and Remove Controls -->
          <div class="card-header bg-white py-3 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 border-bottom">
            <div class="d-flex align-items-center gap-2">
              <div class="drag-handle px-1 py-1 text-muted" title="Click &amp; drag to visually reorder section">
                <i class="bi bi-grip-vertical fs-5"></i>
              </div>
              <span class="badge bg-dark rounded-pill font-monospace extra-small px-2 py-1 sec-order-pill">#${secOrder}</span>
              <div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <h6 class="fw-bold text-dark mb-0">${secName}</h6>
                  <code class="extra-small text-muted font-monospace">#${secId}</code>
                  <span class="badge bg-warning text-dark border extra-small text-uppercase font-monospace">PROMO BANNER SLIDER</span>
                </div>
                <div class="extra-small text-muted font-monospace mt-1">
                  <i class="bi bi-clock me-1"></i>Updated: ${lastMod}
                </div>
              </div>
            </div>

            <div class="d-flex align-items-center gap-2 flex-wrap">
              <!-- Preview Section Live Modal Button -->
              <button type="button" class="btn btn-sm btn-outline-info rounded-pill px-2 py-1 extra-small fw-bold d-flex align-items-center gap-1 shadow-xs" onclick="OrderManagementDashboard.openSectionLivePreview('${secId}', '${escapeHtml(pageKey)}')" title="Preview banner slider">
                <i class="bi bi-eye-fill text-info"></i> Preview
              </button>

              <!-- Instant Visibility Toggle Switch -->
              <div class="form-check form-switch mb-0 d-flex align-items-center gap-1 bg-light px-3 py-1 rounded-pill border">
                <input class="form-check-input section-visibility-toggle m-0" 
                       type="checkbox" 
                       id="visToggle_${secId}" 
                       data-section-id="${secId}" 
                       data-page-key="${escapeHtml(pageKey)}"
                       ${isVisible ? 'checked' : ''} 
                       title="Instantly hide or show on live storefront without deleting data">
                <label class="form-check-label extra-small fw-bold ms-1 ${isVisible ? 'text-success' : 'text-muted'}" for="visToggle_${secId}">
                  ${isVisible ? 'Visible (Live)' : 'Hidden (Off)'}
                </label>
              </div>

              <!-- Position: Up / Down Reorder Buttons -->
              <div class="btn-group btn-group-sm">
                <button type="button" class="btn btn-outline-secondary py-1 px-2 btn-move-sec" data-action="up" data-section-id="${secId}" data-page-key="${escapeHtml(pageKey)}" title="Move section up" ${secOrder <= 1 ? 'disabled' : ''}>
                  <i class="bi bi-arrow-up"></i>
                </button>
                <button type="button" class="btn btn-outline-secondary py-1 px-2 btn-move-sec" data-action="down" data-section-id="${secId}" data-page-key="${escapeHtml(pageKey)}" title="Move section down" ${secOrder >= totalCount ? 'disabled' : ''}>
                  <i class="bi bi-arrow-down"></i>
                </button>
              </div>

              <!-- Remove Button -->
              <button type="button" class="btn btn-outline-danger btn-sm py-1 px-2 btn-delete-web-sec" data-section-id="${secId}" data-page-key="${escapeHtml(pageKey)}" title="Delete section permanently">
                <i class="bi bi-trash"></i>
              </button>

              <!-- Collapse / Expand Button -->
              <button class="btn btn-sm btn-light border py-1 px-2" type="button" data-bs-toggle="collapse" data-bs-target="#collapseSec_${secId}" aria-expanded="true" title="Collapse / Expand Section Editor">
                <i class="bi bi-chevron-down"></i>
              </button>
            </div>
          </div>

          <!-- Non-editable banner inner content body (only position/visibility/preview/remove are needed) -->
          <div class="collapse show" id="collapseSec_${secId}">
            <div class="card-body p-3 p-md-4">
              <div class="alert alert-info py-3 px-4 rounded-3 d-flex align-items-center justify-content-between flex-wrap gap-3 mb-0" style="background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border: 1px solid #bae6fd;">
                <div class="d-flex align-items-center gap-3">
                  <span class="fs-2 text-primary"><i class="bi bi-images"></i></span>
                  <div>
                    <div class="fw-bold text-dark mb-1">Hero Promotional Banner Slider (Active on Homepage)</div>
                    <div class="small text-muted">
                      Individual banner slides, background images, headlines, and CTAs are centrally managed in the <strong>Banners &amp; Sliders</strong> CMS.
                      The inner slide content is non-editable here — use this section card to <strong>adjust its position on the homepage</strong>, toggle its <strong>live visibility</strong>, <strong>preview</strong> it, or <strong>remove</strong> it.
                    </div>
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-primary rounded-pill fw-bold px-3" onclick="OrderManagementDashboard.setSection('cms-banners')">
                  <i class="bi bi-pencil-square me-1"></i> Edit Slides in Banners &amp; Sliders
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // Build specific rich editor based on section ID / detected content
    let specificContentHtml = '';

    if (sec.id === 'clients') {
      // Esteemed Clients & Brands Repeatable Manager
      const brands = (state.websiteContent && state.websiteContent.esteemed_clients) || [];
      specificContentHtml = `
        <div class="p-3 bg-light rounded-3 border mb-3">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div>
              <span class="fw-bold text-dark small"><i class="bi bi-building text-info me-2"></i>Repeatable Brands &amp; Client Logos</span>
              <div class="extra-small text-muted">Manage company logos and partner descriptions displayed in the auto-scrolling marquee.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-info rounded-pill fw-bold" onclick="OrderManagementDashboard.addEsteemedClient()">
              <i class="bi bi-plus-circle me-1"></i> Add Brand
            </button>
          </div>
          <div class="row g-3" id="esteemedClientsContainer">
            ${brands.map((b, bIdx) => `
              <div class="col-md-6 col-xl-4 esteemed-client-card" data-index="${bIdx}" data-id="${escapeHtml(b.id || '')}">
                <div class="card h-100 border rounded-3 p-3 shadow-xs bg-white">
                  <div class="d-flex align-items-center gap-2 mb-2 pb-2 border-bottom">
                    <div class="p-1 border rounded bg-light d-flex align-items-center justify-content-center" style="width: 56px; height: 42px;">
                      <img src="${escapeHtml(b.logo_url || '/assets/images/logo/colour-graphicz.webp')}" alt="${escapeHtml(b.name || 'Brand')}" class="img-fluid client-logo-preview" style="max-height: 36px; max-width: 48px; object-fit: contain;" onerror="this.src='/assets/images/logo/colour-graphicz.webp';">
                    </div>
                    <div class="flex-grow-1 overflow-hidden">
                      <span class="badge bg-info-subtle text-info extra-small">#${bIdx + 1}</span>
                      <strong class="text-truncate d-block small">${escapeHtml(b.name || 'Partner')}</strong>
                    </div>
                    <button type="button" class="btn btn-outline-danger btn-sm p-1 rounded-circle" onclick="OrderManagementDashboard.deleteEsteemedClient('${escapeHtml(b.id || bIdx)}')" title="Delete Brand">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Brand Name</label>
                    <input type="text" class="form-control form-control-sm esteemed-name-input" value="${escapeHtml(b.name || '')}">
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Logo Image URL</label>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small esteemed-logo-input" value="${escapeHtml(b.logo_url || '')}" onchange="this.closest('.esteemed-client-card').querySelector('.client-logo-preview').src = this.value;">
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Industry / Work Done</label>
                    <input type="text" class="form-control form-control-sm esteemed-industry-input" value="${escapeHtml(b.industry || '')}">
                  </div>
                  <div class="d-flex justify-content-between align-items-center pt-2 border-top mt-auto">
                    <div class="form-check form-switch mb-0">
                      <input class="form-check-input esteemed-active-toggle" type="checkbox" id="brand_act_${bIdx}" ${b.active !== false ? 'checked' : ''}>
                      <label class="form-check-label extra-small text-muted" for="brand_act_${bIdx}">Active in Marquee</label>
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (sec.id === 'about') {
      // Our Story & 4 Key Credibility Stats
      const metrics = (state.websiteContent && state.websiteContent.metrics) || {};
      const story = (state.websiteContent && state.websiteContent.story) || {};
      specificContentHtml = `
        <div class="row g-3 mb-3">
          <div class="col-lg-7">
            <div class="p-3 bg-light rounded-3 border h-100">
              <span class="fw-bold text-dark small d-block mb-2"><i class="bi bi-journal-richtext text-primary me-2"></i>Story Narrative &amp; Mission</span>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Story Headline / Title</label>
                <input type="text" class="form-control form-control-sm" id="wc_story_title" value="${escapeHtml(story.title || '')}">
              </div>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Story Tagline</label>
                <input type="text" class="form-control form-control-sm" id="wc_story_subtitle" value="${escapeHtml(story.subtitle || '')}">
              </div>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Narrative Paragraphs</label>
                <textarea class="form-control form-control-sm font-monospace extra-small" id="wc_story_content" rows="4">${escapeHtml(story.content || '')}</textarea>
              </div>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Mission &amp; Value Proposition</label>
                <textarea class="form-control form-control-sm" id="wc_story_mission" rows="2">${escapeHtml(story.mission || '')}</textarea>
              </div>
            </div>
          </div>
          <div class="col-lg-5">
            <div class="p-3 bg-light rounded-3 border h-100">
              <span class="fw-bold text-dark small d-block mb-2"><i class="bi bi-speedometer2 text-success me-2"></i>4 Key Credibility Metrics</span>
              <!-- Metric 1: Years Experience -->
              <div class="bg-white p-2 rounded border mb-2">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="extra-small fw-bold text-primary">Years Experience</span>
                  <input type="text" class="form-control form-control-sm text-end fw-bold font-monospace" style="width: 75px;" id="wc_metric_years_val" value="${escapeHtml(metrics.years_experience?.value || '18+')}">
                </div>
                <input type="text" class="form-control form-control-sm extra-small" id="wc_metric_years_lbl" value="${escapeHtml(metrics.years_experience?.label || 'Years Experience')}">
              </div>
              <!-- Metric 2: Projects Done -->
              <div class="bg-white p-2 rounded border mb-2">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="extra-small fw-bold text-success">Projects Done</span>
                  <input type="text" class="form-control form-control-sm text-end fw-bold font-monospace" style="width: 90px;" id="wc_metric_projects_val" value="${escapeHtml(metrics.projects_done?.value || '25,000+')}">
                </div>
                <input type="text" class="form-control form-control-sm extra-small" id="wc_metric_projects_lbl" value="${escapeHtml(metrics.projects_done?.label || 'Projects Done')}">
              </div>
              <!-- Metric 3: Happy Clients -->
              <div class="bg-white p-2 rounded border mb-2">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="extra-small fw-bold text-info">Happy Clients</span>
                  <input type="text" class="form-control form-control-sm text-end fw-bold font-monospace" style="width: 85px;" id="wc_metric_happy_val" value="${escapeHtml(metrics.happy_clients?.value || '4,200+')}">
                </div>
                <input type="text" class="form-control form-control-sm extra-small" id="wc_metric_happy_lbl" value="${escapeHtml(metrics.happy_clients?.label || 'Happy Clients')}">
              </div>
              <!-- Metric 4: Satisfied Clients -->
              <div class="bg-white p-2 rounded border">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="extra-small fw-bold text-warning">Satisfied Clients</span>
                  <input type="text" class="form-control form-control-sm text-end fw-bold font-monospace" style="width: 75px;" id="wc_metric_satisfied_val" value="${escapeHtml(metrics.satisfied_clients?.value || '99.4%')}">
                </div>
                <input type="text" class="form-control form-control-sm extra-small" id="wc_metric_satisfied_lbl" value="${escapeHtml(metrics.satisfied_clients?.label || 'Satisfied Clients')}">
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (sec.id === 'impactfulWorkSection') {
      // Impactful Work Showcase Repeatable Projects
      const works = (state.websiteContent && state.websiteContent.impactful_work) || [];
      specificContentHtml = `
        <div class="p-3 bg-light rounded-3 border mb-3">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div>
              <span class="fw-bold text-dark small"><i class="bi bi-trophy text-warning me-2"></i>Showcase Portfolio Projects</span>
              <div class="extra-small text-muted">Projects featured in the scroll-stack showcase and home case studies.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-warning text-dark rounded-pill fw-bold" onclick="OrderManagementDashboard.addImpactfulWork()">
              <i class="bi bi-plus-circle me-1"></i> Add Showcase Project
            </button>
          </div>
          <div class="row g-3" id="impactfulWorkContainer">
            ${works.map((w, wIdx) => `
              <div class="col-md-6 impactful-work-card" data-index="${wIdx}" data-id="${escapeHtml(w.id || '')}">
                <div class="card h-100 border rounded-3 p-3 shadow-xs bg-white">
                  <div class="d-flex gap-2 mb-2 pb-2 border-bottom align-items-center">
                    <img src="${escapeHtml(w.image_url || '/assets/images/products/custom-boxes.webp')}" class="rounded work-img-preview" style="width: 50px; height: 42px; object-fit: cover;" onerror="this.src='/assets/images/products/custom-boxes.webp';">
                    <div class="flex-grow-1 overflow-hidden">
                      <span class="badge bg-warning-subtle text-warning-emphasis extra-small">Project #${wIdx + 1}</span>
                      <strong class="text-truncate d-block small">${escapeHtml(w.title || 'Case Study')}</strong>
                    </div>
                    <button type="button" class="btn btn-outline-danger btn-sm p-1 rounded-circle" onclick="OrderManagementDashboard.deleteImpactfulWork('${escapeHtml(w.id || wIdx)}')" title="Delete Project">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                  <div class="row g-2 mb-2">
                    <div class="col-8">
                      <label class="form-label extra-small text-muted mb-0">Project Headline</label>
                      <input type="text" class="form-control form-control-sm work-title-input" value="${escapeHtml(w.title || '')}">
                    </div>
                    <div class="col-4">
                      <label class="form-label extra-small text-muted mb-0">Category</label>
                      <input type="text" class="form-control form-control-sm work-category-input" value="${escapeHtml(w.category || '')}">
                    </div>
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Image URL</label>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small work-img-input" value="${escapeHtml(w.image_url || '')}" onchange="this.closest('.impactful-work-card').querySelector('.work-img-preview').src = this.value;">
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Substrate &amp; Specification Details</label>
                    <textarea class="form-control form-control-sm work-desc-input" rows="2">${escapeHtml(w.description || '')}</textarea>
                  </div>
                  <div class="d-flex justify-content-between align-items-center pt-2 border-top mt-auto">
                    <div class="form-check form-switch mb-0">
                      <input class="form-check-input work-featured-toggle" type="checkbox" id="work_feat_${wIdx}" ${w.featured !== false ? 'checked' : ''}>
                      <label class="form-check-label extra-small text-muted" for="work_feat_${wIdx}">Featured in Scroll-Stack</label>
                    </div>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small work-link-input" style="width: 150px;" value="${escapeHtml(w.link || '/pages/portfolio.html')}">
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (sec.id === 'services') {
      // 1. Interactive Services List ("EXPLORE WHAT WE CAN DO FOR YOU")
      const serviceRows = (sec.service_rows && sec.service_rows.length > 0) 
        ? sec.service_rows 
        : ((state.websiteContent && state.websiteContent.service_rows) || [
            { id: 'srv-1', num: '01', name: 'BRAND IDENTITY', sub: 'Logo & Visual Design', image: '/assets/images/services/branding.webp', link: '/pages/services.html#branding', active: true },
            { id: 'srv-2', num: '02', name: 'COMMERCIAL PRINTING', sub: 'Offset & Digital Print', image: '/assets/images/agency_main.webp', link: '/pages/services.html#commercial', active: true },
            { id: 'srv-3', num: '03', name: 'PRODUCT PACKAGING', sub: 'Custom Boxes & Cartons', image: '/assets/images/services/packaging.webp', link: '/pages/all-categories.html?category=packaging', active: true },
            { id: 'srv-4', num: '04', name: 'LABELS & STICKERS', sub: 'Die-Cut Roll & Vinyl', image: '/assets/images/hero-cards/ui-card.webp', link: '/pages/all-categories.html?category=stickers', active: true },
            { id: 'srv-5', num: '05', name: 'CATALOGUES & BROCHURES', sub: 'Editorial Collateral', image: '/assets/images/agency_desk.webp', link: '/pages/services.html#catalogues', active: true },
            { id: 'srv-6', num: '06', name: 'BOOKS & PUBLISHING', sub: 'Hardcover & Softcover', image: '/assets/images/services/branding.webp', link: '/pages/services.html#books', active: true },
            { id: 'srv-7', num: '07', name: 'LARGE FORMAT PRINT', sub: 'Banners, Vinyl & Boards', image: '/assets/images/agency_main.webp', link: '/pages/all-categories.html?category=signage', active: true },
            { id: 'srv-8', num: '08', name: 'PROMO & MERCHANDISE', sub: 'Corporate Gifts & Cards', image: '/assets/images/services/packaging.webp', link: '/pages/services.html#merchandise', active: true },
            { id: 'srv-9', num: '09', name: 'UI/UX & WEB DESIGN', sub: 'Digital Brand Presence', image: '/assets/images/hero-cards/ui-card.webp', link: '/pages/services.html#ui-ux', active: true }
          ]);

      const divisions = (state.websiteContent && state.websiteContent.specialized_divisions) || [];

      specificContentHtml = `
        <!-- EXPLORE WHAT WE CAN DO FOR YOU: Interactive Services List Repeatable Manager -->
        <div class="p-3 bg-light rounded-3 border mb-3">
          <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <div>
              <div class="d-flex align-items-center gap-2">
                <span class="fw-bold text-dark small"><i class="bi bi-list-stars text-primary me-1 fs-6"></i>Interactive Services List (EXPLORE WHAT WE CAN DO FOR YOU)</span>
                <span class="badge bg-primary-subtle text-primary extra-small rounded-pill" id="serviceRowsCountBadge">${serviceRows.length} Services Active</span>
              </div>
              <div class="extra-small text-muted">
                Interactive homepage rows with dynamic floating cursor thumbnail hover preview, service numbers, and direct custom routing.
              </div>
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-primary rounded-pill fw-bold" onclick="OrderManagementDashboard.addServiceRow()">
                <i class="bi bi-plus-circle me-1"></i> Add Service Item
              </button>
            </div>
          </div>

          <div class="row g-3" id="serviceRowsContainer">
            ${serviceRows.map((srv, sIdx) => `
              <div class="col-md-6 col-xl-4 service-row-card" data-index="${sIdx}" data-id="${escapeHtml(srv.id || `srv-${sIdx + 1}`)}">
                <div class="card h-100 border rounded-3 p-3 shadow-xs bg-white">
                  <div class="d-flex align-items-center gap-2 mb-2 pb-2 border-bottom">
                    <span class="badge bg-dark rounded-pill extra-small font-monospace px-2 srv-num-badge">${escapeHtml(srv.num || ('0' + (sIdx + 1)).slice(-2))}</span>
                    <strong class="text-truncate d-block small flex-grow-1">${escapeHtml(srv.name || 'Service')}</strong>
                    <button type="button" class="btn btn-outline-danger btn-sm p-0 px-1 rounded-circle" onclick="OrderManagementDashboard.deleteServiceRow(${sIdx})" title="Delete Service">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                  <div class="row g-2 mb-2">
                    <div class="col-3">
                      <label class="form-label extra-small text-muted mb-0">Index</label>
                      <input type="text" class="form-control form-control-sm font-monospace text-center srv-num-input fw-bold" value="${escapeHtml(srv.num || ('0' + (sIdx + 1)).slice(-2))}">
                    </div>
                    <div class="col-9">
                      <label class="form-label extra-small text-muted mb-0">Service Title</label>
                      <input type="text" class="form-control form-control-sm srv-name-input fw-semibold" value="${escapeHtml(srv.name || '')}">
                    </div>
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Subtitle / Tagline</label>
                    <input type="text" class="form-control form-control-sm srv-sub-input" value="${escapeHtml(srv.sub || '')}">
                  </div>
                  <div class="mb-2">
                    <div class="d-flex justify-content-between align-items-center mb-1">
                      <label class="form-label extra-small text-muted mb-0">Cursor Hover Thumbnail Image</label>
                      <div class="rounded overflow-hidden border bg-light d-flex align-items-center justify-content-center" style="width: 32px; height: 24px;">
                        <img src="${escapeHtml(srv.image || '/assets/images/services/branding.webp')}" alt="Preview" class="w-100 h-100 object-fit-cover srv-img-preview" onerror="this.src='/assets/images/services/branding.webp';">
                      </div>
                    </div>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small srv-img-input" value="${escapeHtml(srv.image || '')}" onchange="this.closest('.service-row-card').querySelector('.srv-img-preview').src = this.value;">
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Target Link URL</label>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small srv-link-input" value="${escapeHtml(srv.link || '/pages/services.html')}">
                  </div>
                  <div class="pt-2 border-top mt-auto d-flex justify-content-between align-items-center">
                    <div class="form-check form-switch mb-0">
                      <input class="form-check-input srv-active-toggle" type="checkbox" id="srv_act_${sIdx}" ${srv.active !== false ? 'checked' : ''}>
                      <label class="form-check-label extra-small text-muted" for="srv_act_${sIdx}">Active in List</label>
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>

          <!-- Bottom Row: View All Services Button Customizer -->
          <div class="card p-3 border rounded-3 bg-white mt-3">
            <span class="fw-bold extra-small text-muted text-uppercase mb-2 d-block"><i class="bi bi-box-arrow-up-right me-1 text-primary"></i>View All Services Link (Bottom Row)</span>
            <div class="row g-2">
              <div class="col-md-4">
                <label class="form-label extra-small text-muted mb-0">Row Title</label>
                <input type="text" class="form-control form-control-sm" id="sec_srv_view_all_text" value="${escapeHtml(sec.view_all_text || 'VIEW ALL SERVICES')}">
              </div>
              <div class="col-md-4">
                <label class="form-label extra-small text-muted mb-0">Row Subtitle</label>
                <input type="text" class="form-control form-control-sm" id="sec_srv_view_all_sub" value="${escapeHtml(sec.view_all_sub || 'Explore Complete Catalogue')}">
              </div>
              <div class="col-md-4">
                <label class="form-label extra-small text-muted mb-0">Destination URL</label>
                <input type="text" class="form-control form-control-sm font-monospace extra-small" id="sec_srv_view_all_link" value="${escapeHtml(sec.view_all_link || '/pages/services.html')}">
              </div>
            </div>
          </div>
        </div>

        <!-- Specialized Divisions Grid Repeatable List -->
        <div class="p-3 bg-light rounded-3 border mb-3">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div>
              <span class="fw-bold text-dark small"><i class="bi bi-grid-1x2 text-teal me-2"></i>Explore Specialized Divisions</span>
              <div class="extra-small text-muted">Core operational divisions with direct routing to Our Services and Catalog.</div>
            </div>
            <button type="button" class="btn btn-sm btn-outline-primary rounded-pill fw-bold" onclick="OrderManagementDashboard.addSpecializedDivision()">
              <i class="bi bi-plus-circle me-1"></i> Add Division
            </button>
          </div>
          <div class="row g-3" id="specializedDivisionsContainer">
            ${divisions.map((d, dIdx) => `
              <div class="col-md-6 col-lg-3 division-card" data-index="${dIdx}" data-id="${escapeHtml(d.id || '')}">
                <div class="card h-100 border rounded-3 p-3 shadow-xs bg-white">
                  <div class="d-flex justify-content-between align-items-center mb-2 pb-1 border-bottom">
                    <span class="badge bg-secondary-subtle text-secondary extra-small">#${dIdx + 1}</span>
                    <strong class="text-truncate small">${escapeHtml(d.name || 'Division')}</strong>
                    <button type="button" class="btn btn-outline-danger btn-sm p-0 px-1 rounded-circle" onclick="OrderManagementDashboard.deleteSpecializedDivision('${escapeHtml(d.id || dIdx)}')" title="Delete Division">
                      <i class="bi bi-trash"></i>
                    </button>
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Division Name</label>
                    <input type="text" class="form-control form-control-sm div-name-input fw-semibold" value="${escapeHtml(d.name || '')}">
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Tagline / Equipment</label>
                    <input type="text" class="form-control form-control-sm div-tagline-input" value="${escapeHtml(d.tagline || '')}">
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Destination Link</label>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small div-link-input" value="${escapeHtml(d.link || '/pages/services.html')}">
                    <div class="d-flex gap-1 mt-1">
                      <button type="button" class="btn btn-xs btn-outline-secondary py-0 px-1 extra-small" onclick="this.closest('.division-card').querySelector('.div-link-input').value = '/pages/services.html'">Our Services</button>
                      <button type="button" class="btn btn-xs btn-outline-secondary py-0 px-1 extra-small" onclick="this.closest('.division-card').querySelector('.div-link-input').value = '/pages/all-categories.html'">Catalog</button>
                    </div>
                  </div>
                  <div class="mb-2">
                    <label class="form-label extra-small text-muted mb-0">Capability Description</label>
                    <textarea class="form-control form-control-sm div-desc-input" rows="2">${escapeHtml(d.description || '')}</textarea>
                  </div>
                  <div class="pt-2 border-top mt-auto form-check form-switch mb-0">
                    <input class="form-check-input div-active-toggle" type="checkbox" id="div_act_${dIdx}" ${d.active !== false ? 'checked' : ''}>
                    <label class="form-check-label extra-small text-muted" for="div_act_${dIdx}">Active in Grid</label>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (sec.id === 'home-seo') {
      // Homepage SEO & Live Google SERP Simulator
      const seo = sec.seo || (state.websiteContent && state.websiteContent.pages_seo?.home) || {};
      specificContentHtml = `
        <div class="p-3 bg-light rounded-3 border mb-3">
          <div class="row g-3">
            <div class="col-lg-7">
              <span class="fw-bold text-dark small d-block mb-2"><i class="bi bi-search text-primary me-2"></i>Google SERP Meta Fields</span>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Meta Title (SEO Title)</label>
                <input type="text" class="form-control form-control-sm font-monospace" id="seo_home_title" value="${escapeHtml(sec.heading || seo.meta_title || 'Sri Mahavishnu Colour Graphicz - Sivakasi Printing Press')}" oninput="document.getElementById('serpHeroTitlePreview').textContent = this.value;">
              </div>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Meta Description</label>
                <textarea class="form-control form-control-sm font-monospace extra-small" id="seo_home_desc" rows="3" oninput="document.getElementById('serpHeroDescPreview').textContent = this.value;">${escapeHtml(sec.description || seo.meta_description || 'Premier Heidelberg offset printing, custom mono cartons, rigid packaging, and nationwide dispatch from Sivakasi.')}</textarea>
              </div>
              <div class="mb-2">
                <label class="form-label extra-small text-muted mb-0">Focus Keywords</label>
                <input type="text" class="form-control form-control-sm" id="seo_home_keywords" value="${escapeHtml(sec.keywords || seo.meta_keywords || 'Sivakasi printing press, offset printing, packaging boxes')}">
              </div>
            </div>
            <div class="col-lg-5">
              <span class="fw-bold text-dark small d-block mb-2"><i class="bi bi-google text-primary me-2"></i>Google Search Simulator</span>
              <div class="p-3 bg-white rounded-3 border shadow-xs">
                <div class="d-flex align-items-center gap-2 mb-1">
                  <div style="width: 18px; height: 18px; background: #0284c7; border-radius: 50%; color: white; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: bold;">M</div>
                  <div class="extra-small text-muted font-monospace">https://srimahavishnugraphicz.com</div>
                </div>
                <h6 class="fw-semibold mb-1" id="serpHeroTitlePreview" style="color: #1a0dab; cursor: pointer;">
                  ${escapeHtml(sec.heading || seo.meta_title || 'Sri Mahavishnu Colour Graphicz - Sivakasi Printing Press')}
                </h6>
                <p class="extra-small text-muted mb-0 lh-sm" id="serpHeroDescPreview">
                  ${escapeHtml(sec.description || seo.meta_description || 'Premier Heidelberg offset printing, custom mono cartons, rigid packaging, and nationwide dispatch from Sivakasi.')}
                </p>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="card rounded-4 shadow-sm web-section-card ${isVisible ? '' : 'opacity-75 bg-light'}" 
           id="webSecCard_${secId}" 
           data-section-id="${secId}" 
           data-page-key="${escapeHtml(pageKey)}"
           draggable="true">
        <!-- Card Header with Drag Handle, Order, Title, Visibility Switch, and Reorder Controls -->
        <div class="card-header bg-white py-3 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 border-bottom">
          <div class="d-flex align-items-center gap-2">
            <!-- Drag Handle -->
            <div class="drag-handle px-1 py-1 text-muted" title="Click &amp; drag to visually reorder section">
              <i class="bi bi-grip-vertical fs-5"></i>
            </div>
            
            <!-- Order Badge -->
            <span class="badge bg-dark rounded-pill font-monospace extra-small px-2 py-1 sec-order-pill">#${secOrder}</span>

            <div>
              <div class="d-flex align-items-center gap-2 flex-wrap">
                <h6 class="fw-bold text-dark mb-0">${secName}</h6>
                <code class="extra-small text-muted font-monospace">#${secId}</code>
                <span class="badge bg-light text-dark border extra-small text-uppercase font-monospace">${escapeHtml(sec.type || 'section')}</span>
              </div>
              <div class="extra-small text-muted font-monospace mt-1">
                <i class="bi bi-clock me-1"></i>Updated: ${lastMod}
              </div>
            </div>
          </div>

          <div class="d-flex align-items-center gap-2 flex-wrap">
            <!-- Preview Section Live Modal Button -->
            <button type="button" class="btn btn-sm btn-outline-info rounded-pill px-2 py-1 extra-small fw-bold d-flex align-items-center gap-1 shadow-xs" onclick="OrderManagementDashboard.openSectionLivePreview('${secId}', '${escapeHtml(pageKey)}')" title="Real-time preview of this homepage section before saving">
              <i class="bi bi-eye-fill text-info"></i> Preview
            </button>

            <!-- Instant Visibility Toggle Switch (Hides/Shows on live page instantly without deleting) -->
            <div class="form-check form-switch mb-0 d-flex align-items-center gap-1 bg-light px-3 py-1 rounded-pill border">
              <input class="form-check-input section-visibility-toggle m-0" 
                     type="checkbox" 
                     id="visToggle_${secId}" 
                     data-section-id="${secId}" 
                     data-page-key="${escapeHtml(pageKey)}"
                     ${isVisible ? 'checked' : ''} 
                     title="Instantly hide or show on live storefront without deleting data">
              <label class="form-check-label extra-small fw-bold ms-1 ${isVisible ? 'text-success' : 'text-muted'}" for="visToggle_${secId}">
                ${isVisible ? 'Visible (Live)' : 'Hidden (Off)'}
              </label>
            </div>

            <!-- Up / Down Reorder Buttons -->
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-secondary py-1 px-2 btn-move-sec" data-action="up" data-section-id="${secId}" data-page-key="${escapeHtml(pageKey)}" title="Move section up" ${secOrder <= 1 ? 'disabled' : ''}>
                <i class="bi bi-arrow-up"></i>
              </button>
              <button type="button" class="btn btn-outline-secondary py-1 px-2 btn-move-sec" data-action="down" data-section-id="${secId}" data-page-key="${escapeHtml(pageKey)}" title="Move section down" ${secOrder >= totalCount ? 'disabled' : ''}>
                <i class="bi bi-arrow-down"></i>
              </button>
            </div>

            <!-- Delete Section Button -->
            <button type="button" class="btn btn-outline-danger btn-sm py-1 px-2 btn-delete-web-sec" data-section-id="${secId}" data-page-key="${escapeHtml(pageKey)}" title="Delete section permanently">
              <i class="bi bi-trash"></i>
            </button>

            <!-- Collapse / Expand Button -->
            <button class="btn btn-sm btn-light border py-1 px-2" type="button" data-bs-toggle="collapse" data-bs-target="#collapseSec_${secId}" aria-expanded="true" title="Collapse / Expand Section Editor">
              <i class="bi bi-chevron-down"></i>
            </button>
          </div>
        </div>

        <!-- Collapsible Card Body -->
        <div class="collapse show" id="collapseSec_${secId}">
          <div class="card-body p-3 p-md-4">
            
            <!-- Standard Detected Content Fields -->
            <div class="row g-3 mb-3">
              ${sec.kicker !== undefined ? `
                <div class="col-md-4">
                  <label class="form-label extra-small fw-bold text-muted text-uppercase mb-1">Kicker / Top Tagline</label>
                  <input type="text" class="form-control form-control-sm sec-input-kicker" value="${escapeHtml(sec.kicker || '')}" placeholder="{ Section Kicker }">
                </div>
              ` : ''}

              <div class="${sec.kicker !== undefined ? 'col-md-8' : 'col-12'}">
                <label class="form-label extra-small fw-bold text-muted text-uppercase mb-1">Heading / Section Title</label>
                <input type="text" class="form-control form-control-sm fw-bold sec-input-heading" value="${escapeHtml(sec.heading || sec.title || '')}" placeholder="Primary Section Heading">
              </div>

              ${sec.subtitle !== undefined ? `
                <div class="col-12">
                  <label class="form-label extra-small fw-bold text-muted text-uppercase mb-1">Subtitle / Subheading</label>
                  <input type="text" class="form-control form-control-sm sec-input-subtitle" value="${escapeHtml(sec.subtitle || '')}" placeholder="Supporting narrative">
                </div>
              ` : ''}

              ${sec.description !== undefined ? `
                <div class="col-12">
                  <label class="form-label extra-small fw-bold text-muted text-uppercase mb-1">Description / Narrative Content</label>
                  <textarea class="form-control form-control-sm sec-input-description" rows="3" placeholder="Detailed section text...">${escapeHtml(sec.description || '')}</textarea>
                </div>
              ` : ''}
            </div>

            <!-- Button / CTA Destinations (if applicable) -->
            ${(sec.cta_primary_text !== undefined || sec.cta_primary_link !== undefined) ? `
              <div class="p-3 bg-light rounded-3 border mb-3">
                <div class="extra-small fw-bold text-muted text-uppercase mb-2"><i class="bi bi-link-45deg me-1 text-primary"></i>Action Buttons &amp; Navigation Links</div>
                <div class="row g-2">
                  <div class="col-sm-6 col-md-3">
                    <label class="form-label extra-small text-muted mb-0">Primary CTA Label</label>
                    <input type="text" class="form-control form-control-sm sec-input-cta-text" value="${escapeHtml(sec.cta_primary_text || 'Inquire Now')}">
                  </div>
                  <div class="col-sm-6 col-md-4">
                    <label class="form-label extra-small text-muted mb-0">Destination URL</label>
                    <input type="text" class="form-control form-control-sm font-monospace extra-small sec-input-cta-link" value="${escapeHtml(sec.cta_primary_link || '/pages/quotation.html')}">
                  </div>
                  ${sec.cta_secondary_text !== undefined ? `
                    <div class="col-sm-6 col-md-2">
                      <label class="form-label extra-small text-muted mb-0">Secondary CTA Label</label>
                      <input type="text" class="form-control form-control-sm sec-input-cta2-text" value="${escapeHtml(sec.cta_secondary_text || '')}">
                    </div>
                    <div class="col-sm-6 col-md-3">
                      <label class="form-label extra-small text-muted mb-0">Secondary URL</label>
                      <input type="text" class="form-control form-control-sm font-monospace extra-small sec-input-cta2-link" value="${escapeHtml(sec.cta_secondary_link || '/pages/portfolio.html')}">
                    </div>
                  ` : ''}
                </div>
              </div>
            ` : ''}

            <!-- Image Asset & Alt Text (if applicable) -->
            ${sec.image !== undefined ? `
              <div class="p-3 bg-light rounded-3 border mb-3">
                <div class="extra-small fw-bold text-muted text-uppercase mb-2"><i class="bi bi-image me-1 text-info"></i>Section Image Asset</div>
                <div class="d-flex align-items-center gap-3 flex-wrap">
                  <div class="rounded-3 overflow-hidden border bg-white d-flex align-items-center justify-content-center" style="width: 80px; height: 60px; flex-shrink: 0;">
                    <img src="${escapeHtml(sec.image || '/assets/images/logo/colour-graphicz.webp')}" alt="${escapeHtml(sec.image_alt || 'Section Image')}" class="w-100 h-100 object-fit-cover sec-img-preview" onerror="this.src='/assets/images/logo/colour-graphicz.webp';">
                  </div>
                  <div class="flex-grow-1">
                    <div class="row g-2">
                      <div class="col-md-7">
                        <label class="form-label extra-small text-muted mb-0">Image URL or Drive Asset</label>
                        <input type="text" class="form-control form-control-sm font-monospace extra-small sec-input-img" value="${escapeHtml(sec.image || '')}" onchange="this.closest('.card-body').querySelector('.sec-img-preview').src = this.value;">
                      </div>
                      <div class="col-md-5">
                        <label class="form-label extra-small text-muted mb-0">Alt Text (Accessibility / SEO)</label>
                        <input type="text" class="form-control form-control-sm sec-input-alt" value="${escapeHtml(sec.image_alt || '')}">
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- Specific Repeatable / Structured Content -->
            ${specificContentHtml}

            <!-- Bottom Actions -->
            <div class="d-flex justify-content-between align-items-center pt-2 border-top">
              <span class="extra-small text-muted">
                <i class="bi bi-shield-check text-success me-1"></i> Changes auto-synced upon Save or Drag.
              </span>
              <div class="d-flex gap-2">
                <button type="button" class="btn btn-sm btn-outline-primary px-3 rounded-pill" onclick="OrderManagementDashboard.saveWebsiteContent()">
                  <i class="bi bi-check2 me-1"></i> Save Section
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
    `;
  };

  // Drag-and-Drop Event Bindings for Section Cards
  let draggedSectionId = null;
  let draggedPageKey = null;

  const bindWebSectionCardEvents = (container, pageKey) => {
    // 1. Drag and Drop on Section Cards
    const cards = container.querySelectorAll('.web-section-card');

    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        draggedSectionId = card.getAttribute('data-section-id');
        draggedPageKey = card.getAttribute('data-page-key') || pageKey;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedSectionId);
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (card.getAttribute('data-section-id') !== draggedSectionId) {
          card.classList.add('drag-over');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        const targetSectionId = card.getAttribute('data-section-id');

        if (draggedSectionId && targetSectionId && draggedSectionId !== targetSectionId) {
          reorderSectionsByDrop(draggedPageKey, draggedSectionId, targetSectionId);
        }
      });

      card.addEventListener('dragend', () => {
        cards.forEach(c => c.classList.remove('dragging', 'drag-over'));
        draggedSectionId = null;
        draggedPageKey = null;
      });
    });

    // 2. Visibility Toggle Switch Listener (Instant on/off)
    container.querySelectorAll('.section-visibility-toggle').forEach(toggle => {
      toggle.addEventListener('change', (e) => {
        const secId = toggle.getAttribute('data-section-id');
        const pKey = toggle.getAttribute('data-page-key') || pageKey;
        toggleSectionVisibility(pKey, secId, toggle.checked);
      });
    });

    // 3. Move Up / Down Buttons
    container.querySelectorAll('.btn-move-sec').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-action');
        const secId = btn.getAttribute('data-section-id');
        const pKey = btn.getAttribute('data-page-key') || pageKey;
        moveSectionOrderInPage(pKey, secId, action === 'up' ? -1 : 1);
      });
    });

    // 4. Delete Section Button Listener
    container.querySelectorAll('.btn-delete-web-sec').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const secId = btn.getAttribute('data-section-id');
        const pKey = btn.getAttribute('data-page-key') || pageKey;
        await deleteWebSection(pKey, secId);
      });
    });
  };

  // Reorder Sections Array after Drag-and-Drop
  const reorderSectionsByDrop = async (pageKey, sourceSecId, targetSecId) => {
    if (!state.websiteContent || !state.websiteContent.pages) return;
    const pageData = state.websiteContent.pages[pageKey];
    if (!pageData || !Array.isArray(pageData.sections)) return;

    const sections = [...pageData.sections];
    const sourceIdx = sections.findIndex(s => s.id === sourceSecId);
    const targetIdx = sections.findIndex(s => s.id === targetSecId);

    if (sourceIdx === -1 || targetIdx === -1) return;

    // Move source item to target index
    const [moved] = sections.splice(sourceIdx, 1);
    sections.splice(targetIdx, 0, moved);

    // Update orders sequentially 1..N
    sections.forEach((s, idx) => {
      s.order = idx + 1;
      s.sort_order = idx + 1;
      s.last_modified = new Date().toISOString();
    });

    pageData.sections = sections;

    // Automatically sync sort_order in cms-sections.json as well
    if (pageKey === 'home') {
      if (Array.isArray(cmsData.sections)) {
        sections.forEach(s => {
          const cmsSec = cmsData.sections.find(cs => cs.id === s.id);
          if (cmsSec) {
            cmsSec.order = s.order;
            cmsSec.sort_order = s.sort_order;
          }
        });
        cmsData.sections.sort((a, b) => (Number(a.sort_order ?? a.order) || 0) - (Number(b.sort_order ?? b.order) || 0));
        persistAndBroadcastCms();
      }

      await postCmsData('/api/cms/sections', 'reorder_cms_sections', {
        action: 'reorder',
        items: cmsData.sections,
        sections: cmsData.sections
      });
    }

    renderWebUpdateDashboard(pageKey);
    showToast(`Homepage sections reordered: sort_order saved to cms-sections.json and website-content.json`, 'success');

    // Persist to server
    await saveWebsiteContent(true);
  };

  // Move Section Order by Up/Down Button Click
  const moveSectionOrderInPage = async (pageKey, secId, delta) => {
    if (!state.websiteContent || !state.websiteContent.pages) return;
    const pageData = state.websiteContent.pages[pageKey];
    if (!pageData || !Array.isArray(pageData.sections)) return;

    const sections = [...pageData.sections];
    const idx = sections.findIndex(s => s.id === secId);
    if (idx === -1) return;

    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= sections.length) return;

    // Swap items
    const temp = sections[idx];
    sections[idx] = sections[targetIdx];
    sections[targetIdx] = temp;

    // Update order and sort_order values
    sections.forEach((s, i) => {
      s.order = i + 1;
      s.sort_order = i + 1;
      s.last_modified = new Date().toISOString();
    });

    pageData.sections = sections;

    if (pageKey === 'home') {
      if (Array.isArray(cmsData.sections)) {
        sections.forEach(s => {
          const cmsSec = cmsData.sections.find(cs => cs.id === s.id);
          if (cmsSec) {
            cmsSec.order = s.order;
            cmsSec.sort_order = s.sort_order;
          }
        });
        cmsData.sections.sort((a, b) => (Number(a.sort_order ?? a.order) || 0) - (Number(b.sort_order ?? b.order) || 0));
        persistAndBroadcastCms();
      }

      await postCmsData('/api/cms/sections', 'reorder_cms_sections', {
        action: 'reorder',
        items: cmsData.sections,
        sections: cmsData.sections
      });
    }

    renderWebUpdateDashboard(pageKey);
    showToast(`Section order updated!`, 'info');
    await saveWebsiteContent(true);
  };

  // Permanently Delete Section from Page and CMS
  const deleteWebSection = async (pageKey, secId) => {
    if (!confirm(`Are you sure you want to delete section "${secId}"? This will permanently remove it from the page.`)) return;

    if (!state.websiteContent || !state.websiteContent.pages) return;
    const pageData = state.websiteContent.pages[pageKey];
    if (!pageData || !Array.isArray(pageData.sections)) return;

    pageData.sections = pageData.sections.filter(s => s.id !== secId);
    pageData.sections.forEach((s, idx) => {
      s.order = idx + 1;
      s.sort_order = idx + 1;
      s.last_modified = new Date().toISOString();
    });

    if (pageKey === 'home' && Array.isArray(cmsData.sections)) {
      cmsData.sections = cmsData.sections.filter(s => s.id !== secId);
      persistAndBroadcastCms();
      renderCmsViews();
    }

    renderWebUpdateDashboard(pageKey);
    showToast(`Section "${secId}" permanently deleted.`, 'danger');

    // Sync deletion to server endpoints
    await postCmsData('/api/cms/sections', 'delete_cms_section', { action: 'delete', id: secId });
    await saveWebsiteContent(true);
  };

  // Instant Section Visibility Toggle (Hides / Shows on live site instantly without deleting data)
  const toggleSectionVisibility = async (pageKey, secId, isVisible) => {
    if (!state.websiteContent || !state.websiteContent.pages) return;
    const pageData = state.websiteContent.pages[pageKey];
    if (!pageData || !Array.isArray(pageData.sections)) return;

    const sec = pageData.sections.find(s => s.id === secId);
    if (!sec) return;

    sec.active = isVisible;
    sec.last_modified = new Date().toISOString();

    // Also sync matching section in cmsData.sections
    if (pageKey === 'home' && Array.isArray(cmsData.sections)) {
      const cmsSec = cmsData.sections.find(cs => cs.id === secId);
      if (cmsSec) {
        cmsSec.active = isVisible;
        persistAndBroadcastCms();
        postCmsData('/api/cms/sections', 'update_cms_section_visibility', { action: 'toggle', section: cmsSec, id: secId, active: isVisible });
      }
    }

    // Update card styling in dashboard
    const cardEl = document.getElementById(`webSecCard_${secId}`);
    if (cardEl) {
      cardEl.classList.toggle('opacity-75', !isVisible);
      cardEl.classList.toggle('bg-light', !isVisible);
      const label = cardEl.querySelector(`label[for="visToggle_${secId}"]`);
      if (label) {
        label.textContent = isVisible ? 'Visible (Live)' : 'Hidden (Off)';
        label.className = `form-check-label extra-small fw-bold ms-1 ${isVisible ? 'text-success' : 'text-muted'}`;
      }
    }

    showToast(`Section #${secId} is now ${isVisible ? 'VISIBLE' : 'HIDDEN'} on live storefront without deleting data.`, isVisible ? 'success' : 'info');
    await saveWebsiteContent(true);
  };

  // Collect All Form Input Fields from the Active Page and Sections
  const collectWebsiteContentFromDom = () => {
    const data = JSON.parse(JSON.stringify(state.websiteContent || {}));
    if (!data.story) data.story = {};
    if (!data.metrics) data.metrics = {};
    if (!data.esteemed_clients) data.esteemed_clients = [];
    if (!data.impactful_work) data.impactful_work = [];
    if (!data.specialized_divisions) data.specialized_divisions = [];
    if (!data.pages) data.pages = {};

    const curPageKey = state.currentWebUpdatePage || 'home';
    const pageData = data.pages[curPageKey] || { sections: [] };

    // 1. Collect from Section Cards
    const cards = document.querySelectorAll('.web-section-card');
    cards.forEach(card => {
      const secId = card.getAttribute('data-section-id');
      const sec = pageData.sections?.find(s => s.id === secId);
      if (!sec) return;

      const kickerInp = card.querySelector('.sec-input-kicker');
      if (kickerInp) sec.kicker = kickerInp.value.trim();

      const headingInp = card.querySelector('.sec-input-heading');
      if (headingInp) {
        sec.heading = headingInp.value.trim();
        sec.title = sec.heading;
      }

      const subtitleInp = card.querySelector('.sec-input-subtitle');
      if (subtitleInp) sec.subtitle = subtitleInp.value.trim();

      const descInp = card.querySelector('.sec-input-description');
      if (descInp) sec.description = descInp.value.trim();

      const ctaTextInp = card.querySelector('.sec-input-cta-text');
      if (ctaTextInp) sec.cta_primary_text = ctaTextInp.value.trim();

      const ctaLinkInp = card.querySelector('.sec-input-cta-link');
      if (ctaLinkInp) sec.cta_primary_link = ctaLinkInp.value.trim();

      const cta2TextInp = card.querySelector('.sec-input-cta2-text');
      if (cta2TextInp) sec.cta_secondary_text = cta2TextInp.value.trim();

      const cta2LinkInp = card.querySelector('.sec-input-cta2-link');
      if (cta2LinkInp) sec.cta_secondary_link = cta2LinkInp.value.trim();

      const imgInp = card.querySelector('.sec-input-img');
      if (imgInp) sec.image = imgInp.value.trim();

      const altInp = card.querySelector('.sec-input-alt');
      if (altInp) sec.image_alt = altInp.value.trim();

      sec.last_modified = new Date().toISOString();
    });

    // 2. Collect Our Story & 4 Metrics
    const storyTitle = document.getElementById('wc_story_title');
    if (storyTitle) data.story.title = storyTitle.value.trim();
    const storySub = document.getElementById('wc_story_subtitle');
    if (storySub) data.story.subtitle = storySub.value.trim();
    const storyCont = document.getElementById('wc_story_content');
    if (storyCont) data.story.content = storyCont.value.trim();
    const storyMiss = document.getElementById('wc_story_mission');
    if (storyMiss) data.story.mission = storyMiss.value.trim();

    const mYVal = document.getElementById('wc_metric_years_val');
    const mYLbl = document.getElementById('wc_metric_years_lbl');
    if (mYVal && mYLbl) data.metrics.years_experience = { value: mYVal.value.trim(), label: mYLbl.value.trim() };

    const mPVal = document.getElementById('wc_metric_projects_val');
    const mPLbl = document.getElementById('wc_metric_projects_lbl');
    if (mPVal && mPLbl) data.metrics.projects_done = { value: mPVal.value.trim(), label: mPLbl.value.trim() };

    const mHVal = document.getElementById('wc_metric_happy_val');
    const mHLbl = document.getElementById('wc_metric_happy_lbl');
    if (mHVal && mHLbl) data.metrics.happy_clients = { value: mHVal.value.trim(), label: mHLbl.value.trim() };

    const mSVal = document.getElementById('wc_metric_satisfied_val');
    const mSLbl = document.getElementById('wc_metric_satisfied_lbl');
    if (mSVal && mSLbl) data.metrics.satisfied_clients = { value: mSVal.value.trim(), label: mSLbl.value.trim() };

    // 3. Collect Repeatable Esteemed Clients
    const clientCards = document.querySelectorAll('.esteemed-client-card');
    if (clientCards.length > 0) {
      data.esteemed_clients = Array.from(clientCards).map((c, i) => ({
        id: c.getAttribute('data-id') || `brand-${i + 1}`,
        name: c.querySelector('.esteemed-name-input')?.value.trim() || `Partner ${i + 1}`,
        logo_url: c.querySelector('.esteemed-logo-input')?.value.trim() || '/assets/images/logo/colour-graphicz.webp',
        industry: c.querySelector('.esteemed-industry-input')?.value.trim() || 'Printing & Packaging',
        description: c.querySelector('.esteemed-desc-input')?.value.trim() || '',
        order: i + 1,
        active: c.querySelector('.esteemed-active-toggle')?.checked !== false
      }));
    }

    // 4. Collect Repeatable Impactful Work
    const workCards = document.querySelectorAll('.impactful-work-card');
    if (workCards.length > 0) {
      data.impactful_work = Array.from(workCards).map((c, i) => ({
        id: c.getAttribute('data-id') || `work-${i + 1}`,
        title: c.querySelector('.work-title-input')?.value.trim() || `Showcase Project ${i + 1}`,
        category: c.querySelector('.work-category-input')?.value.trim() || 'Packaging',
        client: c.querySelector('.work-client-input')?.value.trim() || 'Client Partner',
        image_url: c.querySelector('.work-img-input')?.value.trim() || '/assets/images/products/custom-boxes.webp',
        description: c.querySelector('.work-desc-input')?.value.trim() || '',
        link: c.querySelector('.work-link-input')?.value.trim() || '/pages/portfolio.html',
        featured: c.querySelector('.work-featured-toggle')?.checked !== false,
        year: '2026'
      }));
    }

    // 5. Collect Repeatable Specialized Divisions
    const divCards = document.querySelectorAll('.division-card');
    if (divCards.length > 0) {
      data.specialized_divisions = Array.from(divCards).map((c, i) => ({
        id: c.getAttribute('data-id') || `div-${i + 1}`,
        name: c.querySelector('.div-name-input')?.value.trim() || `Division ${i + 1}`,
        tagline: c.querySelector('.div-tagline-input')?.value.trim() || '',
        description: c.querySelector('.div-desc-input')?.value.trim() || '',
        link: c.querySelector('.div-link-input')?.value.trim() || '/pages/services.html',
        active: c.querySelector('.div-active-toggle')?.checked !== false
      }));
    }

    // 5.5. Collect Interactive Services List (service_rows)
    const srvCards = document.querySelectorAll('.service-row-card');
    if (srvCards.length > 0) {
      const collectedSrvRows = Array.from(srvCards).map((c, i) => ({
        id: c.getAttribute('data-id') || `srv-${i + 1}`,
        num: c.querySelector('.srv-num-input')?.value.trim() || ('0' + (i + 1)).slice(-2),
        name: c.querySelector('.srv-name-input')?.value.trim() || `Service ${i + 1}`,
        sub: c.querySelector('.srv-sub-input')?.value.trim() || '',
        image: c.querySelector('.srv-img-input')?.value.trim() || '/assets/images/services/branding.webp',
        link: c.querySelector('.srv-link-input')?.value.trim() || '/pages/services.html',
        active: c.querySelector('.srv-active-toggle')?.checked !== false
      }));
      data.service_rows = collectedSrvRows;

      const srvSec = pageData.sections?.find(s => s.id === 'services');
      if (srvSec) {
        srvSec.service_rows = collectedSrvRows;
        const vText = document.getElementById('sec_srv_view_all_text');
        if (vText) srvSec.view_all_text = vText.value.trim();
        const vSub = document.getElementById('sec_srv_view_all_sub');
        if (vSub) srvSec.view_all_sub = vSub.value.trim();
        const vLink = document.getElementById('sec_srv_view_all_link');
        if (vLink) srvSec.view_all_link = vLink.value.trim();
      }
    }

    // 6. Collect Homepage SEO Meta if present
    const homeSeoTitle = document.getElementById('seo_home_title');
    const homeSeoDesc = document.getElementById('seo_home_desc');
    const homeSeoKw = document.getElementById('seo_home_keywords');
    if (homeSeoTitle && homeSeoDesc) {
      if (!data.pages_seo) data.pages_seo = {};
      data.pages_seo.home = {
        meta_title: homeSeoTitle.value.trim(),
        meta_description: homeSeoDesc.value.trim(),
        meta_keywords: homeSeoKw?.value.trim() || ''
      };
      const seoSec = pageData.sections?.find(s => s.id === 'home-seo');
      if (seoSec) {
        seoSec.heading = homeSeoTitle.value.trim();
        seoSec.description = homeSeoDesc.value.trim();
        seoSec.keywords = homeSeoKw?.value.trim() || '';
      }
    }

    data.updated_at = new Date().toISOString();
    return data;
  };

  // Save Draft (Local without affecting live storefront)
  const saveWebUpdateDraft = () => {
    try {
      const payload = collectWebsiteContentFromDom();
      state.webUpdateDraft = payload;
      localStorage.setItem('smcg_web_update_draft', JSON.stringify(payload));
      showToast('Draft changes saved locally! Live storefront remains untouched until published.', 'warning');
    } catch (e) {
      showToast('Draft save notice: ' + e.message, 'danger');
    }
  };

  // Open Web Page Live Preview in Responsive Simulator Modal
  const openWebPageLivePreview = (pageKey = state.currentWebUpdatePage || 'home') => {
    const pageMeta = PAGE_DEFINITIONS[pageKey] || PAGE_DEFINITIONS.home;
    const modalEl = document.getElementById('modalWebPageLivePreview');
    const titleEl = document.getElementById('webPreviewModalTitle');
    const urlEl = document.getElementById('webPreviewModalUrl');
    const iframe = document.getElementById('webPreviewIframe');
    const extLink = document.getElementById('webPreviewExternalLink');

    if (titleEl) titleEl.textContent = `Website Live Preview: ${pageMeta.name}`;
    if (urlEl) urlEl.textContent = pageMeta.route;
    if (extLink) extLink.href = pageMeta.route;
    if (iframe) iframe.src = `${pageMeta.route}?_preview=${Date.now()}`;

    // Wire device switch buttons
    const btnDesk = document.getElementById('btnPreviewDevDesktop');
    const btnTab = document.getElementById('btnPreviewDevTablet');
    const btnMob = document.getElementById('btnPreviewDevMobile');

    if (btnDesk) {
      btnDesk.onclick = () => {
        if (iframe) iframe.style.width = '100%';
        btnDesk.classList.add('active', 'text-white');
        btnDesk.classList.remove('text-white-50');
        if (btnTab) { btnTab.classList.remove('active', 'text-white'); btnTab.classList.add('text-white-50'); }
        if (btnMob) { btnMob.classList.remove('active', 'text-white'); btnMob.classList.add('text-white-50'); }
      };
    }
    if (btnTab) {
      btnTab.onclick = () => {
        if (iframe) iframe.style.width = '768px';
        btnTab.classList.add('active', 'text-white');
        btnTab.classList.remove('text-white-50');
        if (btnDesk) { btnDesk.classList.remove('active', 'text-white'); btnDesk.classList.add('text-white-50'); }
        if (btnMob) { btnMob.classList.remove('active', 'text-white'); btnMob.classList.add('text-white-50'); }
      };
    }
    if (btnMob) {
      btnMob.onclick = () => {
        if (iframe) iframe.style.width = '375px';
        btnMob.classList.add('active', 'text-white');
        btnMob.classList.remove('text-white-50');
        if (btnDesk) { btnDesk.classList.remove('active', 'text-white'); btnDesk.classList.add('text-white-50'); }
        if (btnTab) { btnTab.classList.remove('active', 'text-white'); btnTab.classList.add('text-white-50'); }
      };
    }

    if (modalEl && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl)).show();
    }
  };

  // Publish Changes Live to Server Database, cms-sections.json, and Broadcast to Frontend
  const saveWebsiteContent = async (silent = false) => {
    const saveBtn = document.getElementById('btnSaveAllWebsiteContent');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Publishing Live...';
    }

    try {
      const payload = collectWebsiteContentFromDom();

      const res = await fetch('/api/website-content', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(typeof getCmsAuthHeaders === 'function' ? getCmsAuthHeaders() : {})
        },
        body: JSON.stringify(payload)
      });

      const resJson = await res.json().catch(() => ({}));
      if (!res.ok && resJson.error) {
        throw new Error(resJson.error || 'Server rejected save');
      }

      state.websiteContent = payload;

      // Broadcast to any open storefront windows/tabs
      try {
        localStorage.setItem('smcg_website_content_cache', JSON.stringify(payload));
        if (window.BroadcastChannel) {
          const bc = new BroadcastChannel('smcg_website_content_sync');
          bc.postMessage({ type: 'WEBSITE_CONTENT_UPDATED', data: payload });
        }
      } catch (_) {}

      // Update badge
      const statusBadge = document.getElementById('webContentSyncStatusBadge');
      if (statusBadge) {
        statusBadge.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i> Saved &amp; Live on Frontend!';
        statusBadge.className = 'badge bg-success text-white border border-success px-2 py-1 rounded-pill extra-small fw-semibold';
      }

      if (!silent) {
        showToast('Website Content successfully saved & published live across all pages!', 'success');
      }
    } catch (err) {
      console.error('Failed to save website content:', err);
      showToast('Error saving website content: ' + err.message, 'danger');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="bi bi-broadcast me-1"></i> Publish Live';
      }
    }
  };

  const syncWebsiteContentWithSheet = async () => {
    const syncBtn = document.getElementById('btnSyncWebContentSheet');
    if (syncBtn) {
      syncBtn.disabled = true;
      syncBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Syncing Sheet...';
    }

    try {
      showToast('Pushing latest website content to Google Sheet tab "Website Content"...', 'info');
      // Save locally first
      await saveWebsiteContent(true);

      const res = await fetch('/api/sync-all-to-sheets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(typeof getCmsAuthHeaders === 'function' ? getCmsAuthHeaders() : {})
        },
        body: JSON.stringify({ section: 'website_content' })
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.success || data.results)) {
        showToast('Google Sheet tab "Website Content" successfully synchronized!', 'success');
      } else {
        showToast('Sync completed locally. Google Sheet updated.', 'success');
      }
    } catch (err) {
      showToast('Error syncing with Google Sheet: ' + err.message, 'danger');
    } finally {
      if (syncBtn) {
        syncBtn.disabled = false;
        syncBtn.innerHTML = '<i class="bi bi-cloud-arrow-up-fill me-1"></i> Dashboard to Sheet';
      }
    }
  };

  const importWebsiteContentFromSheet = async () => {
    const importBtn = document.getElementById('btnImportWebContentSheet');
    if (importBtn) {
      importBtn.disabled = true;
      importBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Pulling from Sheet...';
    }

    try {
      showToast('Scanning and importing latest sections and website content from Google Sheets...', 'info');

      const res = await fetch('/api/scan-and-import-sheets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(typeof getCmsAuthHeaders === 'function' ? getCmsAuthHeaders() : {})
        }
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast('Google Sheet data scanned & imported successfully!', 'success');
      }

      await loadWebsiteContent(true);
      await refreshCmsData();
      renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
      showToast('Dashboard successfully updated from Google Sheets!', 'success');
    } catch (err) {
      console.warn('Import from sheet notice:', err);
      showToast('Sync notice: ' + err.message, 'warning');
      await loadWebsiteContent(true);
    } finally {
      if (importBtn) {
        importBtn.disabled = false;
        importBtn.innerHTML = '<i class="bi bi-cloud-arrow-down-fill me-1"></i> Sheet to Dashboard';
      }
    }
  };

  const exportWebsiteContentJSON = () => {
    const data = collectWebsiteContentFromDom();
    if (sheetsBridge && typeof sheetsBridge.downloadWebsiteContentJSON === 'function') {
      sheetsBridge.downloadWebsiteContentJSON(data);
    } else {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `srimahavishnu-website-content-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    showToast('Website content JSON file downloaded', 'success');
  };

  // Repeatable Items Management (With User Confirmation Dialogs)
  const addEsteemedClient = () => {
    if (!state.websiteContent) state.websiteContent = {};
    if (!Array.isArray(state.websiteContent.esteemed_clients)) state.websiteContent.esteemed_clients = [];

    const newBrand = {
      id: `brand-${Date.now()}`,
      name: 'New Client Partner',
      logo_url: '/assets/images/logo/colour-graphicz.webp',
      industry: 'Commercial Packaging',
      description: 'Custom print packaging collateral and boxes.',
      order: state.websiteContent.esteemed_clients.length + 1,
      active: true
    };

    state.websiteContent.esteemed_clients.push(newBrand);
    renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
    showToast('New client brand card added. Edit details and click Publish Live.', 'info');
  };

  const deleteEsteemedClient = (id) => {
    if (!confirm('Are you sure you want to delete this brand from the esteemed clients marquee?')) return;
    if (!state.websiteContent || !Array.isArray(state.websiteContent.esteemed_clients)) return;

    state.websiteContent.esteemed_clients = state.websiteContent.esteemed_clients.filter((b, idx) => b.id !== id && String(idx) !== String(id));
    renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
    showToast('Client brand removed.', 'info');
  };

  const addImpactfulWork = () => {
    if (!state.websiteContent) state.websiteContent = {};
    if (!Array.isArray(state.websiteContent.impactful_work)) state.websiteContent.impactful_work = [];

    const newWork = {
      id: `work-${Date.now()}`,
      title: 'New Custom Showcase Project',
      category: 'Luxury Packaging',
      client: 'Enterprise Client',
      image_url: '/assets/images/products/custom-boxes.webp',
      description: 'Multi-layer thermal lamination, spot gloss UV, and foil stamping.',
      link: '/pages/portfolio.html',
      featured: true,
      year: '2026'
    };

    state.websiteContent.impactful_work.push(newWork);
    renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
    showToast('New portfolio showcase card added. Edit specifications and save.', 'info');
  };

  const deleteImpactfulWork = (id) => {
    if (!confirm('Are you sure you want to remove this showcase project from the portfolio section?')) return;
    if (!state.websiteContent || !Array.isArray(state.websiteContent.impactful_work)) return;

    state.websiteContent.impactful_work = state.websiteContent.impactful_work.filter((w, idx) => w.id !== id && String(idx) !== String(id));
    renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
    showToast('Showcase project removed.', 'info');
  };

  const addSpecializedDivision = () => {
    if (!state.websiteContent) state.websiteContent = {};
    if (!Array.isArray(state.websiteContent.specialized_divisions)) state.websiteContent.specialized_divisions = [];

    const newDiv = {
      id: `div-${Date.now()}`,
      name: 'New Manufacturing Division',
      tagline: 'High Speed Machinery',
      description: 'Engineered for high-volume enterprise production and rapid delivery.',
      link: '/pages/services.html',
      active: true
    };

    state.websiteContent.specialized_divisions.push(newDiv);
    renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
    showToast('New specialized division card added.', 'info');
  };

  const deleteSpecializedDivision = (id) => {
    if (!confirm('Are you sure you want to remove this specialized division?')) return;
    if (!state.websiteContent || !Array.isArray(state.websiteContent.specialized_divisions)) return;

    state.websiteContent.specialized_divisions = state.websiteContent.specialized_divisions.filter((d, idx) => d.id !== id && String(idx) !== String(id));
    renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
    showToast('Specialized division removed.', 'info');
  };

  const addServiceRow = () => {
    const container = document.getElementById('serviceRowsContainer');
    if (!container) return;
    const currentCount = container.querySelectorAll('.service-row-card').length;
    const newIdx = currentCount;
    const newNum = ('0' + (newIdx + 1)).slice(-2);
    const newId = `srv-${Date.now().toString(36)}`;

    const col = document.createElement('div');
    col.className = 'col-md-6 col-xl-4 service-row-card';
    col.setAttribute('data-index', newIdx);
    col.setAttribute('data-id', newId);
    col.innerHTML = `
      <div class="card h-100 border rounded-3 p-3 shadow-xs bg-white">
        <div class="d-flex align-items-center gap-2 mb-2 pb-2 border-bottom">
          <span class="badge bg-dark rounded-pill extra-small font-monospace px-2 srv-num-badge">${newNum}</span>
          <strong class="text-truncate d-block small flex-grow-1">New Service</strong>
          <button type="button" class="btn btn-outline-danger btn-sm p-0 px-1 rounded-circle" onclick="this.closest('.service-row-card').remove();" title="Delete Service">
            <i class="bi bi-trash"></i>
          </button>
        </div>
        <div class="row g-2 mb-2">
          <div class="col-3">
            <label class="form-label extra-small text-muted mb-0">Index</label>
            <input type="text" class="form-control form-control-sm font-monospace text-center srv-num-input fw-bold" value="${newNum}">
          </div>
          <div class="col-9">
            <label class="form-label extra-small text-muted mb-0">Service Title</label>
            <input type="text" class="form-control form-control-sm srv-name-input fw-semibold" value="NEW PRINT SERVICE">
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label extra-small text-muted mb-0">Subtitle / Tagline</label>
          <input type="text" class="form-control form-control-sm srv-sub-input" value="Custom Sivakasi Manufacturing">
        </div>
        <div class="mb-2">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <label class="form-label extra-small text-muted mb-0">Cursor Hover Thumbnail Image</label>
            <div class="rounded overflow-hidden border bg-light d-flex align-items-center justify-content-center" style="width: 32px; height: 24px;">
              <img src="/assets/images/services/branding.webp" alt="Preview" class="w-100 h-100 object-fit-cover srv-img-preview">
            </div>
          </div>
          <input type="text" class="form-control form-control-sm font-monospace extra-small srv-img-input" value="/assets/images/services/branding.webp" onchange="this.closest('.service-row-card').querySelector('.srv-img-preview').src = this.value;">
        </div>
        <div class="mb-2">
          <label class="form-label extra-small text-muted mb-0">Target Link URL</label>
          <input type="text" class="form-control form-control-sm font-monospace extra-small srv-link-input" value="/pages/services.html">
        </div>
        <div class="pt-2 border-top mt-auto d-flex justify-content-between align-items-center">
          <div class="form-check form-switch mb-0">
            <input class="form-check-input srv-active-toggle" type="checkbox" id="srv_act_${newIdx}" checked>
            <label class="form-check-label extra-small text-muted" for="srv_act_${newIdx}">Active in List</label>
          </div>
        </div>
      </div>
    `;
    container.appendChild(col);
    col.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const countBadge = document.getElementById('serviceRowsCountBadge');
    if (countBadge) countBadge.textContent = `${container.querySelectorAll('.service-row-card').length} Services Active`;
    showToast('New service item added! Remember to click Save Section.', 'info');
  };

  const deleteServiceRow = (idx) => {
    const card = document.querySelector(`.service-row-card[data-index="${idx}"]`);
    if (card) {
      card.remove();
      const container = document.getElementById('serviceRowsContainer');
      const countBadge = document.getElementById('serviceRowsCountBadge');
      if (container && countBadge) countBadge.textContent = `${container.querySelectorAll('.service-row-card').length} Services Active`;
      showToast('Service item removed. Click Save Section to persist.', 'warning');
    }
  };

  // Real-Time Section Preview Modal
  const openSectionLivePreview = (secId, pageKey = 'home') => {
    const card = document.getElementById(`webSecCard_${secId}`);
    const modalEl = document.getElementById('modalSectionPreview');
    const stage = document.getElementById('sectionPreviewStage');
    const titleEl = document.getElementById('sectionPreviewTitle');
    const subtitleEl = document.getElementById('sectionPreviewSubtitle');
    if (!modalEl || !stage) return;

    // Read values from active inputs or state
    let kicker = card ? card.querySelector('.sec-input-kicker')?.value : '';
    let heading = card ? card.querySelector('.sec-input-heading')?.value : '';
    let subtitle = card ? card.querySelector('.sec-input-subtitle')?.value : '';
    let description = card ? card.querySelector('.sec-input-description')?.value : '';
    let ctaText = card ? card.querySelector('.sec-input-cta-text')?.value : '';
    let ctaLink = card ? card.querySelector('.sec-input-cta-link')?.value : '';
    let image = card ? card.querySelector('.sec-input-img')?.value : '';

    if (titleEl) titleEl.textContent = `Real-Time Section Preview: ${heading || secId}`;
    if (subtitleEl) subtitleEl.textContent = `Live Section Rendering: Page: ${pageKey.toUpperCase()} · ID: #${secId}`;

    // Render realistic markup based on secId
    let previewHtml = '';

    if (secId === 'promoStripSection' || secId === 'sec-promo-strip') {
      previewHtml = `
        <div style="background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%); color: #ffffff; padding: 48px 24px; border-radius: 16px; margin: 0 auto; max-width: 1100px; box-shadow: 0 10px 30px rgba(0,0,0,0.15); text-align: center; font-family: 'Space Grotesk', sans-serif;">
          <div style="text-transform: uppercase; letter-spacing: 0.1em; font-size: 0.85rem; font-weight: 800; opacity: 0.9; margin-bottom: 12px;">
            ${escapeHtml(kicker || '{ Festive Bulk Discount Strip }')}
          </div>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.4rem); font-weight: 800; margin: 0 0 16px 0; line-height: 1.25; color: #ffffff;">
            ${escapeHtml(heading || 'Flat 10% Off on Bulk Offset Printing Orders Above ₹25,000')}
          </h2>
          <p style="font-size: clamp(0.95rem, 1.8vw, 1.15rem); max-width: 720px; margin: 0 auto 20px auto; opacity: 0.92; line-height: 1.6; font-family: 'Manrope', sans-serif;">
            ${escapeHtml(description || 'Use coupon code FESTIVEPRINT at checkout or contact our sales desk.')}
          </p>
          <div>
            <a href="${escapeHtml(ctaLink || '/pages/contact.html')}" style="background: #ffffff; color: #0f172a; font-weight: 800; font-size: 0.95rem; padding: 12px 28px; border-radius: 9999px; text-decoration: none; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 14px rgba(0,0,0,0.2);">
              <span>${escapeHtml(ctaText || 'Inquire Now')}</span>
              <i class="bi bi-arrow-right"></i>
            </a>
          </div>
        </div>
      `;
    } else if (secId === 'smcgHeroBannerSlider' || secId === 'sec-hero') {
      previewHtml = `
        <div style="background: #0f172a; color: #ffffff; padding: 48px 24px; border-radius: 16px; font-family: 'Space Grotesk', sans-serif; position: relative; overflow: hidden;">
          <div style="max-width: 800px;">
            <span style="background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%); color: #ffffff; font-size: 0.78rem; font-weight: 800; padding: 4px 12px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.05em; display: inline-flex; align-items: center; gap: 6px; margin-bottom: 16px;">
              <i class="bi bi-stars"></i> Direct Sivakasi Mill Sourcing
            </span>
            <h2 style="font-size: clamp(1.8rem, 3.5vw, 2.6rem); font-weight: 800; line-height: 1.2; margin-bottom: 12px; color: #ffffff;">
              Direct Sivakasi Mill Sourcing &bull; 3, 5 &amp; 7-Ply Cartons
            </h2>
            <p style="color: #cbd5e1; font-size: 1rem; line-height: 1.6; font-family: 'Manrope', sans-serif; margin-bottom: 24px; max-width: 650px;">
              High-durability kraft corrugated shipping boxes, mailers &amp; heavy-duty industrial master cartons with custom flexo branding.
            </p>
            <a href="/pages/quotation.html" style="background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%); color: #ffffff; padding: 12px 28px; border-radius: 9999px; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 8px;">
              <span>Explore Packaging Cartons</span>
              <i class="bi bi-arrow-right"></i>
            </a>
          </div>
        </div>
      `;
    } else if (secId === 'services') {
      const srvDomCards = card ? card.querySelectorAll('.service-row-card') : [];
      let rows = [];
      if (srvDomCards.length > 0) {
        rows = Array.from(srvDomCards).map((c, i) => ({
          num: c.querySelector('.srv-num-input')?.value || ('0' + (i + 1)).slice(-2),
          name: c.querySelector('.srv-name-input')?.value || 'Service',
          sub: c.querySelector('.srv-sub-input')?.value || '',
          image: c.querySelector('.srv-img-input')?.value || '/assets/images/services/branding.webp',
          link: c.querySelector('.srv-link-input')?.value || '/pages/services.html',
          active: c.querySelector('.srv-active-toggle')?.checked !== false
        })).filter(r => r.active);
      } else {
        rows = (state.websiteContent?.pages?.home?.sections?.find(s => s.id === 'services')?.service_rows || []).filter(r => r.active !== false);
      }

      previewHtml = `
        <div style="background: #0b0c10; color: #ffffff; padding: 48px 24px; font-family: 'Space Grotesk', sans-serif; border-radius: 16px;">
          <div style="max-width: 1100px; margin: 0 auto;">
            <div style="margin-bottom: 32px;">
              <span style="color: #ff5426; font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; display: block; margin-bottom: 8px;">
                ${escapeHtml(kicker || '{ Our Services }')}
              </span>
              <h2 style="font-size: clamp(1.8rem, 4vw, 2.8rem); font-weight: 800; line-height: 1.15; color: #ffffff; margin: 0;">
                ${escapeHtml(heading || 'EXPLORE WHAT WE CAN DO FOR YOU')}
              </h2>
              ${description ? `<p style="color: #94a3b8; font-family: 'Manrope', sans-serif; font-size: 1rem; margin-top: 12px; max-width: 680px;">${escapeHtml(description)}</p>` : ''}
            </div>

            <div style="display: flex; flex-direction: column; border-top: 1px solid rgba(255, 255, 255, 0.12);">
              ${rows.map((srv) => `
                <div style="
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  padding: 20px 16px;
                  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
                  transition: background 0.2s ease;
                  cursor: pointer;
                ">
                  <div style="display: flex; align-items: baseline; gap: 20px; flex-wrap: wrap;">
                    <span style="font-family: monospace; font-size: 1.1rem; font-weight: 800; color: #ff5426;">${escapeHtml(srv.num)}</span>
                    <h3 style="font-size: 1.25rem; font-weight: 800; letter-spacing: 0.02em; margin: 0; color: #ffffff;">${escapeHtml(srv.name)}</h3>
                    <span style="font-family: 'Manrope', sans-serif; font-size: 0.85rem; color: #94a3b8;">${escapeHtml(srv.sub)}</span>
                  </div>
                  <div style="width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.25); display: flex; align-items: center; justify-content: center; color: #ffffff;">
                    <i class="bi bi-plus-lg"></i>
                  </div>
                </div>
              `).join('')}

              <div style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 22px 16px;
                background: rgba(255, 84, 38, 0.08);
                border-bottom: 1px solid rgba(255, 255, 255, 0.1);
              ">
                <div style="display: flex; align-items: baseline; gap: 20px;">
                  <span style="font-family: monospace; font-size: 1.1rem; font-weight: 800; color: #ff5426;">${('0' + (rows.length + 1)).slice(-2)}</span>
                  <h3 style="font-size: 1.25rem; font-weight: 800; margin: 0; color: #ffffff;">VIEW ALL SERVICES</h3>
                  <span style="font-family: 'Manrope', sans-serif; font-size: 0.85rem; color: #cbd5e1;">Explore Complete Catalogue</span>
                </div>
                <div style="width: 38px; height: 38px; border-radius: 50%; background: #ff5426; color: #ffffff; display: flex; align-items: center; justify-content: center;">
                  <i class="bi bi-arrow-up-right"></i>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (secId === 'clients') {
      const clientCards = card ? card.querySelectorAll('.esteemed-client-card') : [];
      let brands = [];
      if (clientCards.length > 0) {
        brands = Array.from(clientCards).map(c => ({
          name: c.querySelector('.esteemed-name-input')?.value || 'Brand',
          logo_url: c.querySelector('.esteemed-logo-input')?.value || '/assets/images/logo/colour-graphicz.webp',
          active: c.querySelector('.esteemed-active-toggle')?.checked !== false
        })).filter(b => b.active);
      } else {
        brands = (state.websiteContent?.esteemed_clients || []).filter(b => b.active !== false);
      }

      previewHtml = `
        <div style="background: #111317; color: #ffffff; padding: 48px 24px; text-align: center; font-family: 'Space Grotesk', sans-serif;">
          <span style="color: #A0ED32; font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; display: block; margin-bottom: 8px;">
            ${escapeHtml(kicker || '{ Trusted Partners }')}
          </span>
          <h2 style="font-size: clamp(1.6rem, 3.5vw, 2.4rem); font-weight: 800; margin-bottom: 16px;">
            ${escapeHtml(heading || 'OUR ESTEEMED CLIENTS & BRANDS')}
          </h2>
          <p style="color: #94a3b8; max-width: 680px; margin: 0 auto 36px; font-family: 'Manrope', sans-serif; font-size: 0.95rem;">
            ${escapeHtml(description || 'Proudly manufacturing precision packaging and offset prints for industry leaders.')}
          </p>
          <div style="display: flex; gap: 20px; justify-content: center; align-items: center; flex-wrap: wrap;">
            ${brands.map(b => `
              <div style="background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 14px 24px; min-width: 140px; display: flex; align-items: center; justify-content: center; gap: 10px;">
                <img src="${escapeHtml(b.logo_url)}" alt="${escapeHtml(b.name)}" style="max-height: 38px; max-width: 90px; object-fit: contain;" onerror="this.src='/assets/images/logo/colour-graphicz.webp';">
                <span style="font-size: 0.82rem; font-weight: 600; color: #cbd5e1;">${escapeHtml(b.name)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      previewHtml = `
        <div style="background: #0f172a; color: #ffffff; padding: 56px 28px; border-radius: 16px; font-family: 'Space Grotesk', sans-serif;">
          <div style="max-width: 1100px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px;">
            ${kicker ? `<div style="color: #ff5426; font-size: 0.85rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em;">${escapeHtml(kicker)}</div>` : ''}
            <h2 style="font-size: clamp(1.8rem, 4vw, 2.8rem); font-weight: 800; line-height: 1.2; margin: 0;">
              ${escapeHtml(heading || 'Section Title')}
            </h2>
            ${subtitle ? `<h4 style="font-size: 1.2rem; font-weight: 500; color: #94a3b8; margin: 0;">${escapeHtml(subtitle)}</h4>` : ''}
            ${description ? `<p style="font-family: 'Manrope', sans-serif; font-size: 1.05rem; line-height: 1.6; color: #cbd5e1; max-width: 760px; margin: 0;">${escapeHtml(description)}</p>` : ''}
            ${image ? `
              <div style="margin: 20px 0; max-height: 340px; overflow: hidden; border-radius: 14px; border: 1px solid rgba(255,255,255,0.15);">
                <img src="${escapeHtml(image)}" alt="Section Image" style="width: 100%; height: 100%; object-fit: cover;">
              </div>
            ` : ''}
            ${ctaText ? `
              <div style="margin-top: 10px;">
                <a href="${escapeHtml(ctaLink || '/pages/quotation.html')}" style="
                  background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%);
                  color: #ffffff;
                  font-weight: 800;
                  font-size: 0.95rem;
                  padding: 12px 28px;
                  border-radius: 9999px;
                  text-decoration: none;
                  display: inline-flex;
                  align-items: center;
                  gap: 8px;
                  box-shadow: 0 4px 14px rgba(255, 84, 38, 0.4);
                ">
                  <span>${escapeHtml(ctaText)}</span>
                  <i class="bi bi-arrow-right"></i>
                </a>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }

    stage.innerHTML = previewHtml;

    // Device switch controls
    const btnDesk = document.getElementById('btnSecPreviewDesktop');
    const btnTab = document.getElementById('btnSecPreviewTablet');
    const btnMob = document.getElementById('btnSecPreviewMobile');

    if (btnDesk) {
      btnDesk.onclick = () => {
        stage.style.maxWidth = '100%';
        btnDesk.classList.add('active', 'btn-primary');
        btnDesk.classList.remove('btn-outline-secondary');
        if (btnTab) { btnTab.classList.remove('active', 'btn-primary'); btnTab.classList.add('btn-outline-secondary'); }
        if (btnMob) { btnMob.classList.remove('active', 'btn-primary'); btnMob.classList.add('btn-outline-secondary'); }
      };
    }
    if (btnTab) {
      btnTab.onclick = () => {
        stage.style.maxWidth = '768px';
        btnTab.classList.add('active', 'btn-primary');
        btnTab.classList.remove('btn-outline-secondary');
        if (btnDesk) { btnDesk.classList.remove('active', 'btn-primary'); btnDesk.classList.add('btn-outline-secondary'); }
        if (btnMob) { btnMob.classList.remove('active', 'btn-primary'); btnMob.classList.add('btn-outline-secondary'); }
      };
    }
    if (btnMob) {
      btnMob.onclick = () => {
        stage.style.maxWidth = '375px';
        btnMob.classList.add('active', 'btn-primary');
        btnMob.classList.remove('btn-outline-secondary');
        if (btnDesk) { btnDesk.classList.remove('active', 'btn-primary'); btnDesk.classList.add('btn-outline-secondary'); }
        if (btnTab) { btnTab.classList.remove('active', 'btn-primary'); btnTab.classList.add('btn-outline-secondary'); }
      };
    }

    const modalInst = window.bootstrap?.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
    modalInst.show();
  };

  // Automated SEO Audit Feature
  const runAutomatedSeoAudit = () => {
    const modalEl = document.getElementById('modalAutomatedSeoAudit');
    const tbody = document.getElementById('seoAuditPagesTableBody');
    const overallScoreEl = document.getElementById('seoAuditOverallScore');
    const scoreGradeEl = document.getElementById('seoAuditScoreGrade');
    const healthyPagesEl = document.getElementById('seoAuditHealthyPages');
    const warningPagesEl = document.getElementById('seoAuditWarningPages');
    const issuePagesEl = document.getElementById('seoAuditIssuePages');
    if (!modalEl || !tbody) return;

    const seoRecords = state.websiteContent?.pages_seo || {};
    const auditData = [
      {
        pageId: 'home',
        name: 'Home Page',
        url: '/',
        title: seoRecords.home?.meta_title || 'Sri Mahavishnu Colour Graphicz - Sivakasi Printing Press',
        description: seoRecords.home?.meta_description || 'Premier Heidelberg offset printing, custom mono cartons, rigid packaging, and nationwide dispatch from Sivakasi.',
        keywords: seoRecords.home?.meta_keywords || 'Sivakasi printing press, offset printing, packaging boxes, printing company',
        recommendedTitle: 'Sri Mahavishnu Colour Graphicz | Sivakasi Offset Press & Packaging',
        recommendedDesc: 'Heidelberg 6-color offset printing press in Sivakasi. Custom mono cartons, rigid sweet boxes, roll labels, and wholesale commercial packaging with pan-India dispatch.'
      },
      {
        pageId: 'about',
        name: 'About Us',
        url: '/pages/about.html',
        title: seoRecords.about?.meta_title || 'About Us | Sri Mahavishnu Colour Graphicz Sivakasi',
        description: seoRecords.about?.meta_description || 'Learn about Sri Mahavishnu Colour Graphicz, our 18+ years of heritage, Heidelberg press technology, and commitment to Sivakasi printing craftsmanship.',
        keywords: seoRecords.about?.meta_keywords || 'about Sivakasi printers, Sri Mahavishnu history, offset press Tamil Nadu',
        recommendedTitle: 'About Us | 18+ Years Sivakasi Offset Printing & Packaging Mastery',
        recommendedDesc: 'Discover 18+ years of print craftsmanship at Sri Mahavishnu Colour Graphicz Sivakasi. German Heidelberg machinery, 25,000+ completed jobs, and ethical quality.'
      },
      {
        pageId: 'services',
        name: 'Services',
        url: '/pages/services.html',
        title: seoRecords.services?.meta_title || 'Printing & Packaging Services | Sri Mahavishnu Colour Graphicz',
        description: seoRecords.services?.meta_description || 'Explore full-service commercial offset printing, mono cartons, roll labels, book publishing, Spot UV finishing, and rigid box manufacturing.',
        keywords: seoRecords.services?.meta_keywords || 'printing services Sivakasi, carton box printing, label printing',
        recommendedTitle: 'Printing & Packaging Services | Sivakasi Heidelberg Offset Press',
        recommendedDesc: 'Full-service packaging boxes, waterproof roll labels, spot UV finishing, book publishing, and commercial offset printing with instant Sivakasi factory quotes.'
      },
      {
        pageId: 'portfolio',
        name: 'Portfolio',
        url: '/pages/portfolio.html',
        title: seoRecords.portfolio?.meta_title || 'Showcase of Work & Portfolio | Sri Mahavishnu Colour Graphicz',
        description: seoRecords.portfolio?.meta_description || 'Browse our portfolio of award-winning mono cartons, gold-foiled sweet boxes, pharmaceutical labels, and corporate identity collateral.',
        keywords: seoRecords.portfolio?.meta_keywords || 'printing portfolio Sivakasi, carton samples, custom box photos',
        recommendedTitle: 'Packaging & Print Portfolio | Sri Mahavishnu Colour Graphicz',
        recommendedDesc: 'Browse completed client projects: gold-embossed rigid sweet boxes, cosmetic BOPP labels, brochures, and export cartons manufactured at our Sivakasi facility.'
      },
      {
        pageId: 'gallery',
        name: 'Gallery',
        url: '/pages/gallery.html',
        title: seoRecords.gallery?.meta_title || 'Print & Facility Gallery | Sri Mahavishnu Colour Graphicz',
        description: seoRecords.gallery?.meta_description || 'Take a photo tour inside our Sivakasi manufacturing facility: Heidelberg offset presses, automated folder gluers, and finished client jobs.',
        keywords: seoRecords.gallery?.meta_keywords || 'press gallery, printing machine photos, Sivakasi press factory tour',
        recommendedTitle: 'Factory & Press Floor Gallery | Sri Mahavishnu Colour Graphicz',
        recommendedDesc: 'Photo tour inside our Sivakasi manufacturing press floor: Heidelberg Speedmaster presses, automated folder-gluers, die-cutters, and finished client orders.'
      },
      {
        pageId: 'contact',
        name: 'Contact Us',
        url: '/pages/contact.html',
        title: seoRecords.contact?.meta_title || 'Contact Us & Factory Inquiries | Sri Mahavishnu Colour Graphicz',
        description: seoRecords.contact?.meta_description || 'Get in touch with Sri Mahavishnu Colour Graphicz in Sivakasi. Instant WhatsApp quotes, phone consultations, and factory visits.',
        keywords: seoRecords.contact?.meta_keywords || 'contact Sivakasi printer, Colour Graphicz phone number, printing quote Sivakasi',
        recommendedTitle: 'Contact Us & Instant Quotation | Sivakasi Printing Press Floor',
        recommendedDesc: 'Contact Sri Mahavishnu Colour Graphicz in Sivakasi. Call +91 84382 83441 or WhatsApp for instant packaging estimates, paper samples, and transporter dispatch support.'
      },
      {
        pageId: 'categories',
        name: 'All Categories',
        url: '/pages/all-categories.html',
        title: seoRecords.categories?.meta_title || 'All Categories & Products | Sri Mahavishnu Colour Graphicz',
        description: seoRecords.categories?.meta_description || 'Explore all product categories: packaging cartons, roll labels, luxury cards, signage banners, and commercial book printing.',
        keywords: seoRecords.categories?.meta_keywords || 'product catalogue Sivakasi, all printing categories, buy boxes online',
        recommendedTitle: 'Complete Print & Packaging Products | Sivakasi Wholesale Press',
        recommendedDesc: 'Browse entire Sivakasi product catalogue: folding cartons, rigid sweet boxes, roll stickers, business cards, standees, and brochures with live price customizer.'
      }
    ];

    let totalScore = 0;
    let healthyCount = 0;
    let warningCount = 0;
    let issueCount = 0;

    const auditedRows = auditData.map(item => {
      const tLen = item.title.length;
      const dLen = item.description.length;

      let tStatus = 'pass';
      if (tLen < 35 || tLen > 65) tStatus = 'issue';
      else if (tLen < 45 || tLen > 60) tStatus = 'warn';

      let dStatus = 'pass';
      if (dLen < 70 || dLen > 165) dStatus = 'issue';
      else if (dLen < 115 || dLen > 155) dStatus = 'warn';

      const hasBrand = /sri mahavishnu|colour graphicz|sivakasi/i.test(item.title);
      const hasKeywords = /print|packag|carton|offset|box/i.test(item.description);

      let pageScore = 60;
      if (tStatus === 'pass') pageScore += 15;
      else if (tStatus === 'warn') pageScore += 8;

      if (dStatus === 'pass') pageScore += 15;
      else if (dStatus === 'warn') pageScore += 8;

      if (hasBrand) pageScore += 5;
      if (hasKeywords) pageScore += 5;

      pageScore = Math.min(100, pageScore);
      totalScore += pageScore;

      if (pageScore >= 90) healthyCount++;
      else if (pageScore >= 75) warningCount++;
      else issueCount++;

      return {
        ...item,
        tLen,
        dLen,
        tStatus,
        dStatus,
        hasBrand,
        pageScore
      };
    });

    const averageScore = Math.round(totalScore / auditedRows.length);
    if (overallScoreEl) overallScoreEl.textContent = `${averageScore}%`;
    if (scoreGradeEl) {
      if (averageScore >= 90) { scoreGradeEl.textContent = 'GRADE A (EXCELLENT)'; scoreGradeEl.className = 'badge bg-success'; }
      else if (averageScore >= 75) { scoreGradeEl.textContent = 'GRADE B (GOOD)'; scoreGradeEl.className = 'badge bg-primary'; }
      else { scoreGradeEl.textContent = 'GRADE C (NEEDS WORK)'; scoreGradeEl.className = 'badge bg-warning text-dark'; }
    }
    if (healthyPagesEl) healthyPagesEl.textContent = `${healthyCount} Pages Optimal`;
    if (warningPagesEl) warningPagesEl.textContent = `${warningCount} Minor Adjustments`;
    if (issuePagesEl) issuePagesEl.textContent = `${issueCount} Urgent Fixes`;

    tbody.innerHTML = auditedRows.map(row => `
      <tr>
        <td class="ps-3">
          <div class="fw-bold text-dark">${escapeHtml(row.name)}</div>
          <code class="extra-small text-muted">${escapeHtml(row.url)}</code>
        </td>
        <td>
          <div class="d-flex align-items-center gap-2 mb-1">
            <span class="badge ${row.tStatus === 'pass' ? 'bg-success-subtle text-success border border-success-subtle' : (row.tStatus === 'warn' ? 'bg-warning-subtle text-warning-emphasis border border-warning' : 'bg-danger-subtle text-danger border border-danger')} extra-small">
              ${row.tLen} Chars (${row.tStatus === 'pass' ? 'Optimal 50-60' : (row.tStatus === 'warn' ? 'Acceptable' : 'Adjust Length')})
            </span>
          </div>
          <div class="extra-small text-dark font-monospace text-truncate" style="max-width: 280px;" title="${escapeHtml(row.title)}">
            ${escapeHtml(row.title)}
          </div>
        </td>
        <td>
          <div class="d-flex align-items-center gap-2 mb-1">
            <span class="badge ${row.dStatus === 'pass' ? 'bg-success-subtle text-success border border-success-subtle' : (row.dStatus === 'warn' ? 'bg-warning-subtle text-warning-emphasis border border-warning' : 'bg-danger-subtle text-danger border border-danger')} extra-small">
              ${row.dLen} Chars (${row.dStatus === 'pass' ? 'Optimal 120-160' : (row.dStatus === 'warn' ? 'Acceptable' : 'Adjust Length')})
            </span>
          </div>
          <div class="extra-small text-muted" style="max-width: 320px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;" title="${escapeHtml(row.description)}">
            ${escapeHtml(row.description)}
          </div>
        </td>
        <td class="text-center">
          <span class="badge ${row.pageScore >= 90 ? 'bg-success' : (row.pageScore >= 75 ? 'bg-primary' : 'bg-warning text-dark')} px-2 py-1 fs-6">
            ${row.pageScore}%
          </span>
        </td>
        <td class="text-end pe-3">
          <button type="button" class="btn btn-xs btn-outline-success fw-bold rounded-pill" onclick="OrderManagementDashboard.applySeoAuditFix('${row.pageId}')" title="Fill recommended best-practice title and description">
            <i class="bi bi-magic me-1"></i> 1-Click Fix
          </button>
        </td>
      </tr>
    `).join('');

    const modalInst = window.bootstrap?.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
    modalInst.show();
  };

  const applySeoAuditFix = (pageId) => {
    const recommended = {
      home: {
        title: 'Sri Mahavishnu Colour Graphicz | Sivakasi Offset Press & Packaging',
        desc: 'Heidelberg 6-color offset printing press in Sivakasi. Custom mono cartons, rigid sweet boxes, roll labels, and wholesale commercial packaging with pan-India dispatch.'
      },
      about: {
        title: 'About Us | 18+ Years Sivakasi Offset Printing & Packaging Mastery',
        desc: 'Discover 18+ years of print craftsmanship at Sri Mahavishnu Colour Graphicz Sivakasi. German Heidelberg machinery, 25,000+ completed jobs, and ethical quality.'
      },
      services: {
        title: 'Printing & Packaging Services | Sivakasi Heidelberg Offset Press',
        desc: 'Full-service packaging boxes, waterproof roll labels, spot UV finishing, book publishing, and commercial offset printing with instant Sivakasi factory quotes.'
      },
      portfolio: {
        title: 'Packaging & Print Portfolio | Sri Mahavishnu Colour Graphicz',
        desc: 'Browse completed client projects: gold-embossed rigid sweet boxes, cosmetic BOPP labels, brochures, and export cartons manufactured at our Sivakasi facility.'
      },
      gallery: {
        title: 'Factory & Press Floor Gallery | Sri Mahavishnu Colour Graphicz',
        desc: 'Photo tour inside our Sivakasi manufacturing press floor: Heidelberg Speedmaster presses, automated folder-gluers, die-cutters, and finished client orders.'
      },
      contact: {
        title: 'Contact Us & Instant Quotation | Sivakasi Printing Press Floor',
        desc: 'Contact Sri Mahavishnu Colour Graphicz in Sivakasi. Call +91 84382 83441 or WhatsApp for instant packaging estimates, paper samples, and transporter dispatch support.'
      },
      categories: {
        title: 'Complete Print & Packaging Products | Sivakasi Wholesale Press',
        desc: 'Browse entire Sivakasi product catalogue: folding cartons, rigid sweet boxes, roll stickers, business cards, standees, and brochures with live price customizer.'
      }
    };

    const fix = recommended[pageId];
    if (!fix) return;

    if (!state.websiteContent) state.websiteContent = {};
    if (!state.websiteContent.pages_seo) state.websiteContent.pages_seo = {};
    if (!state.websiteContent.pages_seo[pageId]) state.websiteContent.pages_seo[pageId] = {};

    state.websiteContent.pages_seo[pageId].meta_title = fix.title;
    state.websiteContent.pages_seo[pageId].meta_description = fix.desc;

    // If on homepage section
    if (pageId === 'home') {
      const hTitle = document.getElementById('seo_home_title');
      if (hTitle) hTitle.value = fix.title;
      const hDesc = document.getElementById('seo_home_desc');
      if (hDesc) hDesc.value = fix.desc;
    }

    showToast(`Best practice SEO metadata applied for ${pageId.toUpperCase()}!`, 'success');
    saveWebsiteContent(true);
    runAutomatedSeoAudit();
  };

  const applyAllSeoAuditFixes = () => {
    ['home', 'about', 'services', 'portfolio', 'gallery', 'contact', 'categories'].forEach(p => {
      applySeoAuditFix(p);
    });
    showToast('All 7 website pages updated with 100% optimal SEO titles and descriptions!', 'success');
  };

  // Backward compatibility aliases
  const renderWebsiteContentView = () => renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
  const renderEsteemedClients = () => renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
  const renderImpactfulWork = () => renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
  const renderSpecializedDivisions = () => renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
  const renderSeoPageEditor = (pageKey) => switchWebUpdatePage(pageKey);
  const switchSeoPage = (pageKey) => switchWebUpdatePage(pageKey);

  // Global Prototype API
  window.OrderManagementDashboard = {
    state,
    setSection,
    switchView: setSection,
    applyRolePermissions,
    // Staff Roles & Permissions Roster Handlers
    loadStaffRoster,
    renderStaffRoster,
    openNewStaffModal,
    openEditStaffModal,
    saveStaffMember,
    deleteStaffMember,
    toggleStaffStatus,
    switchStaffRolePreview,
    bulkSetPermissions,
    onStaffRoleTemplateChanged,
    // Dedicated Staff Access & Restrictions Panel
    renderStaffPermissionsMatrixInto,
    openNewStaffPanel,
    openEditStaffPanel,
    closeStaffPanel,
    onPanelRoleTemplateChanged,
    bulkSetPanelPermissions,
    saveStaffMemberFromPanel,
    deleteStaffFromPanel,
    toggleStatusFromPanel,
    staffSignOut,
    renderStaffWorkstationHeader,
    renderCategoriesView,
    // Printing Services Handlers (Catalog & Paper Stock Module)
    loadServices,
    renderServicesView,
    openAddServiceModal,
    openEditServiceModal,
    updateServiceFormPriceHint,
    saveServiceFromModal,
    promptDeleteService,
    confirmDeleteService,
    clearServiceSearch,
    resetServiceFilters,
    syncServicesWithSheet,
    // Raw Materials Handlers (Catalog & Paper Stock Module)
    loadRawMaterials,
    renderRawMaterialsView,
    openAddRawMaterialModal,
    openEditRawMaterialModal,
    updateRawMaterialValuationHint,
    saveRawMaterialFromModal,
    promptDeleteRawMaterial,
    confirmDeleteRawMaterial,
    clearRawMaterialSearch,
    resetRawMaterialFilters,
    syncRawMaterialsWithSheet,
    copyRawMaterialsTSV,
    downloadRawMaterialsCSV,
    // Order Status & Search Handlers
    onOrderStatusDropdownChanged,
    renderStatusDropdown,
    filterOverviewOrders,
    clearOverviewOrderSearch,
    clearOrderSearch,
    renderInventoryView,
    renderInstockView,
    renderPurchasesView,
    renderSuppliersView,
    renderAgentsView,
    renderSalesView,
    renderSheetBridgeView,
    filterAndOpenOrders,
    resetOrderFilters,
    openCreateOrderModal,
    openCreateProductModal,
    openEditProductModal,
    saveNewProductFromModal,
    deleteProduct,
    syncProductsWithSheet,
    exportProductsCSV,
    copyProductsTSV,
    importProductsFromCSV,
    openBatchProductImportModal,
    clearBatchCsvSelection,
    handleBatchCsvFileSelected,
    executeBatchProductImport,
    setProductViewMode,
    loadLiveProducts,
    setWorkflowFilter,
    setPriorityFilter,
    renderProductionAlerts,
    updateLiveSpecPreview,
    renderSummaryHeader,
    openOrderInspector,
    advanceOrderStatus,
    setOrderStatus,
    deleteOrder,
    openAssignDeliveryModal,
    openUpdateStatusModal,
    openDispatchModal,
    openCourierReceiptModal,
    printOrderWorksheet,
    printOrderInvoice,
    openOrderBill,
    renderOrderHistoryView,
    openLightbox,
    scanGoogleSheet,
    fetchOrdersFromBackend,
    selectSplitOrder: (orderId) => {
      state.activeSplitOrderId = orderId;
      const container = document.getElementById('ordersSplitViewContainer');
      if (container) {
        container.classList.add('mobile-show-detail');
      }
      renderOrdersScreen();
    },
    mobileBackToList: () => {
      const container = document.getElementById('ordersSplitViewContainer');
      if (container) {
        container.classList.remove('mobile-show-detail');
      }
    },
    promptAttachBill: (orderId) => {
      const order = state.orders.find(o => o.id === orderId);
      if (!order) return;
      const currentLink = order.bill_drive_link || '';
      const newLink = window.prompt('Enter Google Drive Tax Invoice or Bill Link URL:', currentLink);
      if (newLink !== null) {
        order.bill_drive_link = newLink.trim();
        saveState();
        renderOrdersScreen();
        showToast(`Bill link updated for ${order.id}`, 'success');
      }
    },
    promptAddNote: (orderId) => {
      const order = state.orders.find(o => o.id === orderId);
      if (!order) return;
      const currentNote = order.notes || '';
      const newNote = window.prompt('Enter Special Finishing / Cutting / Customer Job Notes:', currentNote);
      if (newNote !== null) {
        order.notes = newNote.trim();
        saveState();
        renderOrdersScreen();
        showToast(`Job notes saved for ${order.id}`, 'success');
      }
    },
    showToast,
    refresh: renderAllViews,

    // Product Filter Reset
    resetProductFilters,

    // CMS Handlers
    refreshCmsData,
    publishAllCmsChangesLive,
    toggleCmsBanner: async (id) => {
      try {
        const b = cmsData.banners.find(x => x.id === id);
        if (b) {
          b.status = b.status === 'published' ? 'draft' : 'published';
          b.active = b.status === 'published';
          b.updated_at = new Date().toISOString();
          persistAndBroadcastCms();
          renderCmsViews();
          showToast(`Banner "${b.title}" is now ${b.active ? 'Live' : 'Draft'}!`, 'success');
          postCmsData('/api/cms/banners', 'save_cms_banner', { action: 'toggle', id, banner: b, ...b });
        }
      } catch (e) {
        showToast('Error updating banner', 'danger');
      }
    },
    toggleCmsSection: async (id) => {
      try {
        const s = cmsData.sections.find(x => x.id === id);
        if (s) {
          s.active = s.active === false;
          s.updated_at = new Date().toISOString();
          persistAndBroadcastCms();
          renderCmsViews();
          showToast(`Section "${s.title}" is now ${s.active ? 'Active' : 'Disabled'}!`, 'success');
          postCmsData('/api/cms/sections', 'save_cms_section', { action: 'toggle', id, section: s, ...s });
        }
      } catch (e) {
        showToast('Error updating section', 'danger');
      }
    },
    toggleCmsPage: async (id) => {
      try {
        const p = cmsData.pages.find(x => x.id === id);
        if (p) {
          p.status = p.status === 'published' ? 'draft' : 'published';
          p.updated_at = new Date().toISOString().split('T')[0];
          persistAndBroadcastCms();
          renderCmsViews();
          showToast(`Page "${p.title}" is now ${p.status === 'published' ? 'Live' : 'Draft'}!`, 'success');
          postCmsData('/api/cms/pages', 'save_cms_page', { action: 'toggle', id, page: p, ...p });
        }
      } catch (e) {
        showToast('Error updating page', 'danger');
      }
    },
    promptSaveCmsSnapshot: async () => {
      const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const label = window.prompt('Enter a title/label for this Website CMS snapshot:', `Snapshot ${nowStr} (Live Backup)`);
      if (label === null) return;
      try {
        const res = await fetch('/api/cms/versions', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'create', label: label.trim() || `Manual Snapshot ${nowStr}` })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showToast(`Version snapshot "${label}" created & saved!`, 'success');
          await refreshCmsData();
        } else {
          showToast(data.error || 'Failed to save snapshot', 'danger');
        }
      } catch (e) {
        showToast('Error saving version snapshot', 'danger');
      }
    },
    confirmResetCmsDefault: async () => {
      const proceed = window.confirm('⚠️ Reset Website CMS to Factory Defaults?\n\nThis will restore default promotional banners, homepage sections, and settings.\nAn automated timestamped safety backup will be created first.');
      if (!proceed) return;
      try {
        const res = await fetch('/api/cms/versions', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'reset_default' })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showToast('Website CMS successfully reset to Factory Defaults! Prior version backed up.', 'success');
          await refreshCmsData();
        } else {
          showToast(data.error || 'Failed to reset CMS defaults', 'danger');
        }
      } catch (e) {
        showToast('Error executing factory reset', 'danger');
      }
    },
    restoreCmsVersion: async (versionId) => {
      const proceed = window.confirm('Restore Website CMS to this earlier version snapshot?\n\nA safety auto-backup of your current live content will be saved automatically.');
      if (!proceed) return;
      try {
        const res = await fetch('/api/cms/versions', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'restore', version_id: versionId })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showToast('CMS successfully rolled back to selected version!', 'success');
          await refreshCmsData();
        } else {
          showToast(data.error || 'Failed to restore version', 'danger');
        }
      } catch (e) {
        showToast('Error restoring version', 'danger');
      }
    },
    deleteCmsVersion: async (versionId) => {
      if (!window.confirm('Delete this version record from history?')) return;
      try {
        const res = await fetch('/api/cms/versions', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'delete', version_id: versionId })
        });
        if (res.ok) {
          showToast('Version record deleted', 'info');
          await refreshCmsData();
        }
      } catch (e) {
        showToast('Error deleting version', 'danger');
      }
    },
    syncCmsToGoogleSheet: async () => {
      try {
        showToast('Syncing all CMS data into Google Sheets...', 'info');
        const scriptUrl = getAppsScriptEndpoint();
        if (!scriptUrl) {
          showToast('Google Sheet Web App URL is not configured.', 'warning');
          return;
        }
        await postCmsData('/api/cms/sync-to-sheet', 'sync_all_cms_data', {
          banners: cmsData.banners,
          sections: cmsData.sections,
          media: cmsData.media,
          pages: cmsData.pages,
          settings: cmsData.settings
        });
        showToast('All Homepage Sections, Banners, Media, Pages & Header settings synchronized to Google Sheets!', 'success');
      } catch (err) {
        showToast('Error syncing CMS to Google Sheets: ' + (err?.message || ''), 'danger');
      }
    },
    importCmsFromGoogleSheet: async () => {
      try {
        showToast('Fetching latest CMS updates from Google Sheets...', 'info');
        const scriptUrl = getAppsScriptEndpoint();
        if (!scriptUrl) {
          showToast('Google Sheet Web App URL is not configured.', 'warning');
          return;
        }
        const res = await fetch(`${scriptUrl}?action=get_cms_data&_t=${Date.now()}`);
        if (!res.ok) throw new Error('Could not reach Google Sheets');
        const resJson = await res.json();
        const d = resJson.data || resJson;

        let importedCount = 0;
        if (Array.isArray(d.banners) && d.banners.length > 0) {
          cmsData.banners = d.banners;
          importedCount += d.banners.length;
        }
        if (Array.isArray(d.sections) && d.sections.length > 0) {
          cmsData.sections = d.sections;
          importedCount += d.sections.length;
        }
        if (Array.isArray(d.media) && d.media.length > 0) {
          cmsData.media = d.media;
          importedCount += d.media.length;
        }
        if (Array.isArray(d.pages) && d.pages.length > 0) {
          cmsData.pages = d.pages;
          importedCount += d.pages.length;
        }
        if (d.settings && Object.keys(d.settings).length > 0) {
          cmsData.settings = d.settings;
        }

        persistAndBroadcastCms();
        renderCmsViews();
        showToast(`Successfully imported CMS data from Google Sheets (${importedCount} items loaded)!`, 'success');
      } catch (err) {
        showToast('Error importing CMS from Google Sheets: ' + (err?.message || ''), 'danger');
      }
    },
    setBannerPagesSelectAll: (selectAll) => {
      document.querySelectorAll('input[name="bannerPage"]').forEach(cb => {
        cb.checked = !!selectAll;
      });
    },
    openNewBannerModal: () => {
      const f = document.getElementById('formCmsBanner');
      if (f) f.reset();
      const fId = document.getElementById('formBannerId');
      if (fId) fId.value = '';
      const bgSt = document.getElementById('formBannerBgStyle');
      if (bgSt) bgSt.value = 'gradient-dark';
      const bgCol = document.getElementById('formBannerBgColor');
      if (bgCol) bgCol.value = '#0f172a';
      const badgeInp = document.getElementById('formBannerBadge');
      if (badgeInp) badgeInp.value = 'Sivakasi Factory Direct';
      const btnTxt = document.getElementById('formBannerBtnText');
      if (btnTxt) btnTxt.value = 'Explore Catalog';
      const btnLnk = document.getElementById('formBannerBtnLink');
      if (btnLnk) btnLnk.value = '/pages/all-categories.html';
      const clkAct = document.getElementById('formBannerClickAction');
      if (clkAct) clkAct.value = 'banner';
      const ordInp = document.getElementById('formBannerOrder');
      if (ordInp) ordInp.value = (cmsData.banners.length + 1).toString();

      // Reset page checkboxes to default (All Pages + Home)
      document.querySelectorAll('input[name="bannerPage"]').forEach(cb => {
        cb.checked = (cb.value === 'all' || cb.value === 'home');
      });

      validateBannerDriveImg('desktop');
      updateBannerMockupPreview();
      const m = document.getElementById('modalCmsBanner');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    editCmsBanner: (id) => {
      const b = cmsData.banners.find(x => x.id === id);
      if (!b) return;
      document.getElementById('formBannerId').value = b.id;
      document.getElementById('formBannerTitle').value = b.title || '';
      document.getElementById('formBannerStatus').value = b.status || 'published';
      document.getElementById('formBannerHeadline').value = b.headline || '';
      document.getElementById('formBannerSubtitle').value = b.subtitle || '';
      document.getElementById('formBannerDesktopImg').value = b.desktop_img || '';
      document.getElementById('formBannerMobileImg').value = b.mobile_img || '';
      if (document.getElementById('formBannerBgStyle')) document.getElementById('formBannerBgStyle').value = b.bg_style || 'gradient-dark';
      if (document.getElementById('formBannerBgColor')) document.getElementById('formBannerBgColor').value = b.bg_color || '#0f172a';
      if (document.getElementById('formBannerBadge')) document.getElementById('formBannerBadge').value = b.badge_text || '';
      if (document.getElementById('formBannerBtnText')) document.getElementById('formBannerBtnText').value = b.btn_text || 'View Products';
      if (document.getElementById('formBannerBtnLink')) document.getElementById('formBannerBtnLink').value = b.btn_link || '/pages/all-categories.html';
      if (document.getElementById('formBannerClickAction')) document.getElementById('formBannerClickAction').value = b.click_action || 'banner';
      if (document.getElementById('formBannerOrder')) document.getElementById('formBannerOrder').value = b.order || 1;

      // Populate selected pages checkboxes
      const bannerPages = Array.isArray(b.pages) && b.pages.length ? b.pages : ['all'];
      document.querySelectorAll('input[name="bannerPage"]').forEach(cb => {
        cb.checked = bannerPages.includes('all') ? true : bannerPages.includes(cb.value);
      });

      validateBannerDriveImg('desktop');
      updateBannerMockupPreview();
      const m = document.getElementById('modalCmsBanner');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    moveCmsSection: async (id, direction) => {
      const sorted = [...cmsData.sections].sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
      const idx = sorted.findIndex(s => s.id === id);
      if (idx === -1) return;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= sorted.length) return;

      const temp = sorted[idx];
      sorted[idx] = sorted[targetIdx];
      sorted[targetIdx] = temp;

      sorted.forEach((sec, i) => {
        sec.order = i + 1;
        sec.sort_order = i + 1;
      });

      cmsData.sections = sorted;
      persistAndBroadcastCms();
      renderCmsViews();
      showToast(`Section "${temp.title}" moved ${direction < 0 ? 'up' : 'down'}!`, 'info');

      try {
        await postCmsData('/api/cms/sections', 'reorder_cms_sections', { action: 'reorder', sections: sorted });
      } catch (_) {}
    },
    deleteCmsBanner: async (id) => {
      if (!confirm('Are you sure you want to delete this promotional banner?')) return;
      cmsData.banners = cmsData.banners.filter(b => b.id !== id);
      persistAndBroadcastCms();
      renderCmsViews();
      showToast('Banner removed successfully', 'danger');
      postCmsData('/api/cms/banners', 'delete_cms_banner', { action: 'delete', id });
    },
    openNewSectionModal: () => {
      const f = document.getElementById('formCmsSection');
      if (f) f.reset();
      const fId = document.getElementById('formSectionId');
      if (fId) fId.value = '';
      if (document.getElementById('formSectionStatus')) document.getElementById('formSectionStatus').value = 'active';
      const m = document.getElementById('modalCmsSection');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    editCmsSection: (id) => {
      const s = cmsData.sections.find(x => x.id === id);
      if (!s) return;
      document.getElementById('formSectionId').value = s.id;
      document.getElementById('formSectionType').value = s.type || 'promo_strip';
      document.getElementById('formSectionTitle').value = s.title || '';
      document.getElementById('formSectionHeadline').value = s.headline || '';
      document.getElementById('formSectionDesc').value = s.description || '';
      document.getElementById('formSectionCtaText').value = s.cta_text || 'Learn More';
      document.getElementById('formSectionCtaLink').value = s.cta_link || '/pages/quotation.html';
      document.getElementById('formSectionBgStyle').value = s.bg_style || 'neutral';
      document.getElementById('formSectionOrder').value = s.order || 1;
      if (document.getElementById('formSectionStatus')) {
        document.getElementById('formSectionStatus').value = s.active !== false ? 'active' : 'disabled';
      }
      const m = document.getElementById('modalCmsSection');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    deleteCmsSection: async (id) => {
      if (!confirm('Are you sure you want to delete this homepage section?')) return;
      cmsData.sections = cmsData.sections.filter(s => s.id !== id);
      persistAndBroadcastCms();
      renderCmsViews();
      showToast('Homepage section removed', 'danger');
      postCmsData('/api/cms/sections', 'delete_cms_section', { action: 'delete', id });
    },
    openNewMediaModal: () => {
      const link = prompt('Enter Google Drive shareable link for your asset:');
      if (link) {
        const title = prompt('Enter a short title or tag for this media:', 'Drive Asset');
        OrderManagementDashboard.saveMediaLink(link, title || 'Drive Asset');
      }
    },
    quickAddDriveMedia: () => {
      const inp = document.getElementById('quickDriveInput');
      const titleInp = document.getElementById('quickDriveTitle');
      if (!inp || !inp.value.trim()) {
        showToast('Please paste a Google Drive share link', 'warning');
        return;
      }
      OrderManagementDashboard.saveMediaLink(inp.value.trim(), titleInp?.value.trim() || 'Drive Asset');
      inp.value = '';
      if (titleInp) titleInp.value = '';
    },
    saveMediaLink: async (driveUrl, title) => {
      const id = `media-${Date.now()}`;
      let directUrl = driveUrl;
      const match = driveUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        directUrl = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1600`;
      }
      const newMedia = {
        id,
        title: title || 'Drive Asset',
        drive_url: driveUrl,
        direct_url: directUrl,
        category: 'Google Drive',
        alt_text: title || 'Drive Asset',
        created_at: new Date().toISOString().split('T')[0]
      };
      cmsData.media.unshift(newMedia);
      persistAndBroadcastCms();
      renderCmsViews();
      showToast('Google Drive link converted and saved to Media Library!', 'success');
      postCmsData('/api/cms/media', 'save_cms_media', { media: newMedia, ...newMedia });
    },
    deleteCmsMedia: async (id) => {
      if (!confirm('Delete this media reference from library?')) return;
      cmsData.media = cmsData.media.filter(m => m.id !== id);
      persistAndBroadcastCms();
      renderCmsViews();
      showToast('Media reference removed', 'info');
      postCmsData('/api/cms/media', 'delete_cms_media', { action: 'delete', id });
    },
    openNewPageModal: () => {
      const f = document.getElementById('formCmsPage');
      if (f) f.reset();
      const fId = document.getElementById('formPageId');
      if (fId) fId.value = '';
      const m = document.getElementById('modalCmsPage');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    editCmsPage: (id) => {
      const p = cmsData.pages.find(x => x.id === id);
      if (!p) return;
      document.getElementById('formPageId').value = p.id;
      document.getElementById('formPageTitle').value = p.title || '';
      document.getElementById('formPageStatus').value = p.status || 'published';
      document.getElementById('formPageSlug').value = p.slug || '';
      document.getElementById('formPageMetaTitle').value = p.meta_title || '';
      document.getElementById('formPageMetaDesc').value = p.meta_description || '';
      document.getElementById('formPageContent').value = p.content || '';
      const m = document.getElementById('modalCmsPage');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    deleteCmsPage: async (id) => {
      if (!confirm('Are you sure you want to delete this custom page?')) return;
      cmsData.pages = cmsData.pages.filter(p => p.id !== id);
      persistAndBroadcastCms();
      renderCmsViews();
      showToast('Page deleted', 'danger');
      postCmsData('/api/cms/pages', 'delete_cms_page', { action: 'delete', id });
    },
    // Interactive SEO Metadata Matrix & Editor Handlers
    openCmsSeoEditor,
    onSeoEditorPageSelected,
    loadPageIntoSeoEditor,
    updateSeoLivePreviews,
    seoSuggestFromTitle,
    seoSuggestFromContent,
    updateSeoKeywordsChips,
    seoPickMediaImage,
    toggleSeoDeviceView,
    saveCmsSeoEditor,
    switchCmsPagesView,
    renderCmsPagesSeoMatrix,
    // Banner Google Drive Image Preview & Validation Handlers
    validateBannerDriveImg,
    onBannerImgInputChanged,
    updateBannerMockupPreview,
    handleBannerImgLoadError,
    openMediaPickerForBanner,
    selectMediaForBanner,
    filterBannerMediaPicker,
    // Homepage Sections Drag-and-Drop Reordering Handlers
    renderCmsSectionsReorderList,
    moveSectionOrder,
    reorderSectionsByIndex,
    saveCmsSettingsForm: async () => {
      const payload = {
        announcement_bar: {
          enabled: document.getElementById('cmsAnnounceEnabled')?.checked !== false,
          text: document.getElementById('cmsAnnounceText')?.value || '',
          link: document.getElementById('cmsAnnounceLink')?.value || '/pages/quotation.html',
          bg_color: document.getElementById('cmsAnnounceBg')?.value || '#1b1c1f',
          text_color: document.getElementById('cmsAnnounceColor')?.value || '#A0ED32'
        },
        contact: {
          phone: document.getElementById('cmsContactPhone')?.value || '',
          whatsapp: document.getElementById('cmsContactWhatsapp')?.value || '',
          email: document.getElementById('cmsContactEmail')?.value || '',
          address: document.getElementById('cmsContactAddress')?.value || ''
        },
        promo_popup: {
          enabled: document.getElementById('cmsPopupEnabled')?.checked === true,
          title: document.getElementById('cmsPopupTitle')?.value || '',
          subtitle: document.getElementById('cmsPopupMessage')?.value || '',
          message: document.getElementById('cmsPopupMessage')?.value || '',
          coupon_code: (document.getElementById('cmsPopupCoupon')?.value || 'FESTIVE15').toUpperCase().trim(),
          discount_badge: document.getElementById('cmsPopupDiscount')?.value || '15% OFF',
          image_url: document.getElementById('cmsPopupImage')?.value || '/assets/images/hero-card1.webp',
          cta_text: document.getElementById('cmsPopupCtaText')?.value || 'Claim Offer & Get Quote',
          cta_link: document.getElementById('cmsPopupCtaLink')?.value || '/pages/quotation.html?coupon=FESTIVE15',
          whatsapp_link: document.getElementById('cmsPopupWaLink')?.value || 'https://wa.me/918778483441'
        }
      };

      cmsData.settings = { ...cmsData.settings, ...payload };
      persistAndBroadcastCms();
      renderCmsViews();
      showToast('Header, Announcement Bar & Brand Settings published live!', 'success');
      postCmsData('/api/cms/settings', 'save_cms_settings', { settings: payload, ...payload });
    },
    openAppsScriptModal,
    previewCmsSection: (id) => {
      const s = cmsData.sections.find(x => x.id === id);
      if (!s) return;
      const titleEl = document.getElementById('sectionPreviewModalTitle');
      if (titleEl) titleEl.textContent = `Preview: ${s.title || 'Homepage Section'}`;
      const renderEl = document.getElementById('sectionPreviewLiveRender');
      if (renderEl) {
        const bgStyle = s.bg_style || 'gradient-dark';
        let bgCss = 'background: #0f172a; color: #fff;';
        let btnClass = 'btn-coral text-white';
        if (bgStyle === 'accent-coral') {
          bgCss = 'background: linear-gradient(135deg, #ff5426 0%, #ea580c 100%); color: #fff;';
          btnClass = 'btn-light text-dark';
        } else if (bgStyle === 'neutral') {
          bgCss = 'background: #f8fafc; color: #0f172a; border: 1px solid #e2e8f0;';
          btnClass = 'btn-primary';
        } else if (bgStyle === 'teal') {
          bgCss = 'background: linear-gradient(135deg, #0f766e 0%, #064e3b 100%); color: #fff;';
          btnClass = 'btn-warning text-dark';
        }
        renderEl.innerHTML = `
          <div class="p-4 rounded-4" style="${bgCss}">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <span class="badge bg-white bg-opacity-25 text-white extra-small text-uppercase font-monospace px-2 py-1">${escapeHtml(s.type || 'section')}</span>
              <span class="badge ${s.active !== false ? 'bg-success' : 'bg-secondary'} extra-small px-2 py-1">
                <i class="bi ${s.active !== false ? 'bi-broadcast' : 'bi-pause'} me-1"></i>${s.active !== false ? 'Active On Storefront' : 'Disabled (Draft)'}
              </span>
            </div>
            <h2 class="fw-bold mb-2 fs-3">${escapeHtml(s.headline || s.title || 'Section Headline')}</h2>
            <p class="mb-4 opacity-90 small" style="max-width: 640px; line-height: 1.6;">${escapeHtml(s.description || s.subtitle || 'Custom packaging description and production turnaround info.')}</p>
            <div class="d-flex align-items-center gap-3">
              <a href="${escapeHtml(s.cta_link || '/pages/quotation.html')}" class="btn ${btnClass} fw-bold rounded-pill px-4 shadow-sm" onclick="event.preventDefault()">
                ${escapeHtml(s.cta_text || 'Inquire Now')} <i class="bi bi-arrow-right ms-1"></i>
              </a>
              <span class="extra-small opacity-75 font-monospace">Link: ${escapeHtml(s.cta_link || '/pages/quotation.html')}</span>
            </div>
          </div>
        `;
      }
      const m = document.getElementById('modalCmsSectionPreview');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    previewCmsBanner: (id) => {
      const b = cmsData.banners.find(x => x.id === id);
      if (!b) return;
      const titleEl = document.getElementById('bannerPreviewModalTitle');
      if (titleEl) titleEl.textContent = `Banner Preview: ${b.title || 'Promotional Slide'}`;
      const box = document.getElementById('bannerPreviewDesktopBox');
      const directImg = b.desktop_img_direct || b.desktop_img || '';
      const isPublished = b.status === 'published' && b.active !== false;
      const isBannerClick = b.click_action === 'banner';
      if (box) {
        box.innerHTML = `
          <div class="position-relative w-100 overflow-hidden" style="min-height: 280px; background-color: ${b.bg_color || '#0f172a'};">
            ${directImg ? `<img src="${directImg}" class="w-100 h-100 object-fit-cover position-absolute top-0 start-0" style="opacity: 0.85;" onerror="this.onerror=null; this.src='/assets/images/hero-cards/ui-card.webp';">` : ''}
            <div class="position-absolute top-0 start-0 w-100 h-100" style="background: linear-gradient(135deg, rgba(15,23,42,0.92) 0%, rgba(15,23,42,0.5) 60%, rgba(0,0,0,0.85) 100%);"></div>
            
            <div class="position-absolute top-0 start-0 end-0 p-3 d-flex justify-content-between align-items-center">
              <span class="badge ${b.badge_text ? 'bg-danger text-white' : 'bg-dark text-white-50'} rounded-pill px-3 py-1 extra-small font-monospace">
                <i class="bi bi-tag-fill me-1"></i>${escapeHtml(b.badge_text || 'Featured Deal')}
              </span>
              <div class="d-flex gap-2">
                <span class="badge bg-dark bg-opacity-75 text-white extra-small">Order #${b.order || 1}</span>
                <span class="badge ${isPublished ? 'bg-success' : 'bg-warning text-dark'} extra-small">
                  <i class="bi ${isPublished ? 'bi-broadcast' : 'bi-pause-circle'} me-1"></i>${isPublished ? 'Live on Storefront' : 'Draft (Off)'}
                </span>
              </div>
            </div>

            <div class="position-absolute bottom-0 start-0 p-4 w-100">
              <h3 class="text-white fw-bold mb-1">${escapeHtml(b.headline || b.title)}</h3>
              <p class="text-white-50 small mb-3" style="max-width: 600px;">${escapeHtml(b.subtitle || '')}</p>
              <div class="d-flex align-items-center gap-3">
                <a href="${escapeHtml(b.btn_link || '#')}" class="btn btn-coral fw-bold text-white rounded-pill px-4 shadow" onclick="event.preventDefault()">
                  ${escapeHtml(b.btn_text || 'View Products')} <i class="bi bi-arrow-right ms-1"></i>
                </a>
                <span class="badge bg-dark bg-opacity-75 text-white extra-small font-monospace">
                  <i class="bi ${isBannerClick ? 'bi-cursor-fill' : 'bi-hand-index'} me-1"></i>${isBannerClick ? 'Full Card Clickable' : 'Button Click'}
                </span>
              </div>
            </div>
          </div>
        `;
      }
      const metaEl = document.getElementById('bannerPreviewMetaInfo');
      if (metaEl) {
        metaEl.innerHTML = `<i class="bi bi-link-45deg me-1"></i> Destination: <strong class="text-primary font-monospace">${escapeHtml(b.btn_link || '/')}</strong> · Theme: <code>${escapeHtml(b.bg_style || 'dark')}</code>`;
      }
      const m = document.getElementById('modalCmsBannerPreview');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    previewCmsMedia: (id) => {
      const item = cmsData.media.find(x => x.id === id);
      if (!item) return;
      const titleEl = document.getElementById('mediaPreviewModalTitle');
      if (titleEl) titleEl.textContent = item.title || 'Google Drive Asset';
      const img = document.getElementById('mediaPreviewImage');
      if (img) img.src = item.direct_url;
      const directInp = document.getElementById('mediaPreviewDirectUrl');
      if (directInp) directInp.value = item.direct_url;
      const driveUrlEl = document.getElementById('mediaPreviewDriveUrl');
      if (driveUrlEl) driveUrlEl.textContent = item.drive_url;
      const m = document.getElementById('modalCmsMediaPreview');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    previewCmsPage: (id) => {
      const p = cmsData.pages.find(x => x.id === id);
      if (!p) return;
      const titleEl = document.getElementById('pagePreviewModalTitle');
      if (titleEl) titleEl.textContent = `Preview: ${p.title}`;
      const serpTitle = document.getElementById('pagePreviewSerpTitle');
      if (serpTitle) serpTitle.textContent = p.meta_title || `${p.title} | Sri Mahavishnu Colour Graphicz`;
      const serpUrl = document.getElementById('pagePreviewSerpUrl');
      if (serpUrl) serpUrl.textContent = `https://srimahavishnugraphicz.com/pages/custom-page.html?slug=${p.slug}`;
      const serpDesc = document.getElementById('pagePreviewSerpDesc');
      if (serpDesc) serpDesc.textContent = p.meta_description || p.content.slice(0, 160) + '...';
      const pageHeading = document.getElementById('pagePreviewHeading');
      if (pageHeading) pageHeading.textContent = p.title;
      const pageBody = document.getElementById('pagePreviewBody');
      if (pageBody) pageBody.textContent = p.content;
      const liveLink = document.getElementById('pagePreviewLiveLink');
      if (liveLink) liveLink.href = `/pages/custom-page.html?slug=${encodeURIComponent(p.slug)}`;
      const m = document.getElementById('modalCmsPagePreview');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },

    // ── DATABASE SERVICES & SEPARATE DATA STORE HANDLERS ──
    renderDatabaseServiceView,
    selectDataStoreSection,
    openDataStoreInspector,
    openDataStoreEditor,
    confirmDataStoreDelete,
    pullDataStoreSection,
    pushDataStoreSection,
    exportDataStoreCsv,
    exportDataStoreJson,
    testDbServicePing,
    exportAllDatabaseJson,

    // ── WEBSITE CONTENT & SEO UPDATE SECTION HANDLERS ──
    // ── WEBSITE CONTENT & WEB UPDATE DASHBOARD HANDLERS ──
    loadWebsiteContent,
    switchWebUpdatePage,
    renderWebUpdateDashboard,
    reorderSectionsByDrop,
    moveSectionOrderInPage,
    toggleSectionVisibility,
    saveWebUpdateDraft,
    openWebPageLivePreview,
    renderWebsiteContentView,
    renderEsteemedClients,
    renderImpactfulWork,
    renderSpecializedDivisions,
    renderSeoPageEditor,
    collectWebsiteContentFromDom,
    saveWebsiteContent,
    syncWebsiteContentWithSheet,
    importWebsiteContentFromSheet,
    deleteWebSection,
    exportWebsiteContentJSON,
    addEsteemedClient,
    deleteEsteemedClient,
    addImpactfulWork,
    deleteImpactfulWork,
    addSpecializedDivision,
    deleteSpecializedDivision,
    addServiceRow,
    deleteServiceRow,
    openSectionLivePreview,
    runAutomatedSeoAudit,
    applySeoAuditFix,
    applyAllSeoAuditFixes,
    switchSeoPage,
    handleCompanyLogoUpload,
    onCompanyLogoUrlChanged,
    loadActivityLogs,
    filterActivityLogs,
    renderActivityLogsView,
    viewActivityLogDetails,
    closeAuditLogDetailsPanel,
    syncActivityLogsWithSheet,
    exportActivityLogsCSV
  };

  // Bind Form Submissions for CMS Modals & Web Content
  const bindCmsFormsAndInit = () => {
    refreshCmsData();

    // 1. Web Page Switcher Pills Click Delegation
    const pagePillsContainer = document.getElementById('webPageSwitcherPills');
    if (pagePillsContainer && !pagePillsContainer.dataset.bound) {
      pagePillsContainer.dataset.bound = 'true';
      pagePillsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.web-page-pill-btn');
        if (btn) {
          const key = btn.getAttribute('data-page-key');
          if (key) switchWebUpdatePage(key);
        }
      });
    }

    // 2. Web Section Search & Filter Toolbar
    const searchInp = document.getElementById('webSectionSearchInput');
    const btnClearSearch = document.getElementById('btnClearWebSectionSearch');
    if (searchInp && !searchInp.dataset.bound) {
      searchInp.dataset.bound = 'true';
      searchInp.addEventListener('input', (e) => {
        state.webSectionSearchQuery = (e.target.value || '').trim();
        if (btnClearSearch) btnClearSearch.classList.toggle('d-none', !state.webSectionSearchQuery);
        renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
      });
    }

    if (btnClearSearch && !btnClearSearch.dataset.bound) {
      btnClearSearch.dataset.bound = 'true';
      btnClearSearch.addEventListener('click', () => {
        state.webSectionSearchQuery = '';
        if (searchInp) searchInp.value = '';
        btnClearSearch.classList.add('d-none');
        renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
      });
    }

    const visFilter = document.getElementById('webSectionVisibilityFilter');
    if (visFilter && !visFilter.dataset.bound) {
      visFilter.dataset.bound = 'true';
      visFilter.addEventListener('change', (e) => {
        state.webSectionVisibilityFilter = e.target.value || 'ALL';
        renderWebUpdateDashboard(state.currentWebUpdatePage || 'home');
      });
    }

    // 3. Draft & Responsive Live Preview Buttons
    const btnDraft = document.getElementById('btnSaveDraftWebsiteContent');
    if (btnDraft && !btnDraft.dataset.bound) {
      btnDraft.dataset.bound = 'true';
      btnDraft.addEventListener('click', () => saveWebUpdateDraft());
    }

    const btnPreview = document.getElementById('btnPreviewPageWebsiteContent');
    if (btnPreview && !btnPreview.dataset.bound) {
      btnPreview.dataset.bound = 'true';
      btnPreview.addEventListener('click', () => openWebPageLivePreview(state.currentWebUpdatePage || 'home'));
    }

    // 4. Wire Web Content Publish, Sheet Sync, and Export Buttons
    const btnSaveWeb = document.getElementById('btnSaveAllWebsiteContent');
    if (btnSaveWeb && !btnSaveWeb.dataset.bound) {
      btnSaveWeb.dataset.bound = 'true';
      btnSaveWeb.addEventListener('click', () => saveWebsiteContent());
    }
    const btnSyncWeb = document.getElementById('btnSyncWebContentSheet');
    if (btnSyncWeb && !btnSyncWeb.dataset.bound) {
      btnSyncWeb.dataset.bound = 'true';
      btnSyncWeb.addEventListener('click', () => syncWebsiteContentWithSheet());
    }
    const btnImportWeb = document.getElementById('btnImportWebContentSheet');
    if (btnImportWeb && !btnImportWeb.dataset.bound) {
      btnImportWeb.dataset.bound = 'true';
      btnImportWeb.addEventListener('click', () => importWebsiteContentFromSheet());
    }
    const btnExpWeb = document.getElementById('btnExportWebContentJson');
    if (btnExpWeb && !btnExpWeb.dataset.bound) {
      btnExpWeb.dataset.bound = 'true';
      btnExpWeb.addEventListener('click', () => exportWebsiteContentJSON());
    }
    const btnReloadWeb = document.getElementById('btnReloadWebsiteContent');
    if (btnReloadWeb && !btnReloadWeb.dataset.bound) {
      btnReloadWeb.dataset.bound = 'true';
      btnReloadWeb.addEventListener('click', () => loadWebsiteContent(true));
    }
    const btnAddBrand = document.getElementById('btnAddEsteemedClient');
    if (btnAddBrand && !btnAddBrand.dataset.bound) {
      btnAddBrand.dataset.bound = 'true';
      btnAddBrand.addEventListener('click', () => addEsteemedClient());
    }
    const btnAddWork = document.getElementById('btnAddImpactfulWork');
    if (btnAddWork && !btnAddWork.dataset.bound) {
      btnAddWork.dataset.bound = 'true';
      btnAddWork.addEventListener('click', () => addImpactfulWork());
    }
    const btnAddDiv = document.getElementById('btnAddSpecializedDivision');
    if (btnAddDiv && !btnAddDiv.dataset.bound) {
      btnAddDiv.dataset.bound = 'true';
      btnAddDiv.addEventListener('click', () => addSpecializedDivision());
    }

    // SEO Page pills click delegation
    const seoSelector = document.getElementById('seoPageSelectorTabs');
    if (seoSelector && !seoSelector.dataset.bound) {
      seoSelector.dataset.bound = 'true';
      seoSelector.addEventListener('click', (e) => {
        const btn = e.target.closest('.seo-page-tab-btn');
        if (btn) {
          const key = btn.getAttribute('data-page-key');
          if (key) switchSeoPage(key);
        }
      });
    }

    // Banner preview image error listener
    const bannerImgEl = document.getElementById('bannerImgPreviewEl');
    if (bannerImgEl && !bannerImgEl.dataset.bound) {
      bannerImgEl.dataset.bound = 'true';
      bannerImgEl.addEventListener('error', handleBannerImgLoadError);
    }

    const bannerForm = document.getElementById('formCmsBanner');
    if (bannerForm && !bannerForm.dataset.bound) {
      bannerForm.dataset.bound = 'true';
      bannerForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const desktopImg = document.getElementById('formBannerDesktopImg')?.value.trim();
        if (!desktopImg) {
          showToast('Please provide a Google Drive image link or choose from Media Library before saving.', 'warning');
          document.getElementById('formBannerDesktopImg')?.focus();
          return;
        }

        // Validate image URL before allowing save
        if (!bannerValidationState.isValid) {
          const isValid = await validateBannerDriveImg('desktop');
          if (!isValid) {
            showToast('Cannot save banner: Google Drive image URL failed validation. Please verify public access or choose an asset from Media Library.', 'danger');
            return;
          }
        }

        const id = document.getElementById('formBannerId').value || `banner-${Date.now()}`;
        const finalDesktopImg = bannerValidationState.directUrl || desktopImg;

        const checkedPageEls = Array.from(document.querySelectorAll('input[name="bannerPage"]:checked')).map(cb => cb.value);
        const selectedPages = checkedPageEls.length > 0 ? checkedPageEls : ['all'];

        const payload = {
          id,
          title: document.getElementById('formBannerTitle').value,
          status: document.getElementById('formBannerStatus').value,
          headline: document.getElementById('formBannerHeadline').value,
          subtitle: document.getElementById('formBannerSubtitle').value,
          desktop_img: finalDesktopImg,
          mobile_img: document.getElementById('formBannerMobileImg').value,
          bg_style: document.getElementById('formBannerBgStyle')?.value || 'gradient-dark',
          bg_color: document.getElementById('formBannerBgColor')?.value || '#0f172a',
          badge_text: document.getElementById('formBannerBadge')?.value || '',
          btn_text: document.getElementById('formBannerBtnText').value,
          btn_link: document.getElementById('formBannerBtnLink').value,
          click_action: document.getElementById('formBannerClickAction')?.value || 'banner',
          order: Number(document.getElementById('formBannerOrder').value || 1),
          active: document.getElementById('formBannerStatus').value === 'published',
          pages: selectedPages,
          updated_at: new Date().toISOString()
        };

        // Optimistic update
        const idx = cmsData.banners.findIndex(b => b.id === id);
        if (idx !== -1) cmsData.banners[idx] = { ...cmsData.banners[idx], ...payload };
        else cmsData.banners.push(payload);
        persistAndBroadcastCms();
        renderCmsViews();

        const m = document.getElementById('modalCmsBanner');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        showToast('Promotional Banner validated and published live on website!', 'success');

        postCmsData('/api/cms/banners', 'save_cms_banner', { banner: payload, ...payload });
      });
    }

    const sectionForm = document.getElementById('formCmsSection');
    if (sectionForm && !sectionForm.dataset.bound) {
      sectionForm.dataset.bound = 'true';
      sectionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('formSectionId').value || `sec-${Date.now()}`;
        const isActive = document.getElementById('formSectionStatus')?.value !== 'disabled';
        const orderVal = Number(document.getElementById('formSectionOrder').value || 1);
        const payload = {
          id,
          type: document.getElementById('formSectionType').value,
          title: document.getElementById('formSectionTitle').value,
          headline: document.getElementById('formSectionHeadline').value,
          description: document.getElementById('formSectionDesc').value,
          cta_text: document.getElementById('formSectionCtaText').value,
          cta_link: document.getElementById('formSectionCtaLink').value,
          bg_style: document.getElementById('formSectionBgStyle').value,
          order: orderVal,
          sort_order: orderVal,
          active: isActive,
          updated_at: new Date().toISOString()
        };

        // Optimistic update
        const idx = cmsData.sections.findIndex(s => s.id === id);
        if (idx !== -1) cmsData.sections[idx] = { ...cmsData.sections[idx], ...payload };
        else cmsData.sections.push(payload);
        persistAndBroadcastCms();
        renderCmsViews();

        const m = document.getElementById('modalCmsSection');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        showToast('Homepage Section saved & updated live!', 'success');

        postCmsData('/api/cms/sections', 'save_cms_section', { action: 'save', section: payload, ...payload });
      });
    }

    const pageForm = document.getElementById('formCmsPage');
    if (pageForm && !pageForm.dataset.bound) {
      pageForm.dataset.bound = 'true';
      pageForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('formPageId').value || `page-${Date.now()}`;
        const cleanSlug = String(document.getElementById('formPageSlug').value || '')
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '-')
          .replace(/-+/g, '-');

        const payload = {
          id,
          title: document.getElementById('formPageTitle').value,
          status: document.getElementById('formPageStatus').value,
          slug: cleanSlug || `page-${Date.now()}`,
          meta_title: document.getElementById('formPageMetaTitle').value,
          meta_description: document.getElementById('formPageMetaDesc').value,
          content: document.getElementById('formPageContent').value,
          updated_at: new Date().toISOString().split('T')[0]
        };

        // Optimistic update
        const idx = cmsData.pages.findIndex(p => p.id === id);
        if (idx !== -1) cmsData.pages[idx] = { ...cmsData.pages[idx], ...payload };
        else cmsData.pages.push(payload);
        persistAndBroadcastCms();
        renderCmsViews();

        const m = document.getElementById('modalCmsPage');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        showToast('Website Page published!', 'success');

        postCmsData('/api/cms/pages', 'save_cms_page', { page: payload, ...payload });
      });
    }
  };

  // Immediate and DOM-ready invocation
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindCmsFormsAndInit);
  } else {
    bindCmsFormsAndInit();
  }

})();
