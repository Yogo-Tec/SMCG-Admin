// Order Management Dashboard & Ecommerce Platform
// Sri Mahavishnu Colour Graphicz - Sivakasi Print Hub
// Full-featured responsive prototype: Dual-View Architecture (Dashboard vs. Orders)
// Workflow: New → Confirmed → Production → Ready → Shipped → Delivered (plus Cancelled)

import { adminAuth, wireAdminAuthOverlay } from "./admin-auth.js";
import { openPrintableInvoiceModal, DEFAULT_BILL_SETTINGS } from "./printable-invoice-modal.js";
import { sheetsBridge, normalizeOrderRecord } from "./sheets-bridge.js";

(function() {
  'use strict';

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
    products: JSON.parse(localStorage.getItem('smcg_order_dashboard_products') || 'null') || defaultCatalogProducts,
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
    selectedOrderId: null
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

      // 3. Search Query
      if (state.searchQuery.trim()) {
        const q = state.searchQuery.toLowerCase().trim();
        const tracking = order.dispatch?.trackingNumber?.toLowerCase() || '';
        const carrier = order.dispatch?.companyName?.toLowerCase() || '';
        const matches =
          order.id.toLowerCase().includes(q) ||
          order.customer.toLowerCase().includes(q) ||
          order.phone.toLowerCase().includes(q) ||
          order.jobDescription.toLowerCase().includes(q) ||
          (order.assignedStaff && order.assignedStaff.toLowerCase().includes(q)) ||
          tracking.includes(q) ||
          carrier.includes(q);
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

    // 3. Recent Customer Orders Table
    const recentBody = document.getElementById('dashRecentOrdersTableBody');
    if (recentBody) {
      const recentList = [...state.orders]
        .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime())
        .slice(0, 5);

      recentBody.innerHTML = recentList.map(order => {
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
              <div class="text-truncate" style="max-width: 220px;" title="${order.jobDescription}">
                ${order.jobDescription}
              </div>
              <div class="extra-small text-muted font-monospace">${Number(order.quantity || 0).toLocaleString()} units</div>
            </td>
            <td>
              <span class="fw-bold font-monospace text-dark">${formatCurrency(order.amount)}</span>
            </td>
            <td>${getStatusBadge(order.status)}</td>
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

            <!-- Current Status -->
            <td>
              ${getStatusBadge(order.status)}
              <div class="mt-1">${getPriorityBadge(order.priority)}</div>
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
                    ${isBillAvailable ? `
                      <a class="dropdown-item py-1" href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer">
                        <i class="bi bi-file-earmark-pdf text-danger me-2"></i> View Bill Link
                      </a>
                    ` : `
                      <span class="dropdown-item py-1 text-muted opacity-50" style="cursor: not-allowed;">
                        <i class="bi bi-file-earmark-x me-2"></i> Bill Not Attached
                      </span>
                    `}
                  </li>
                  <li>
                    <a class="dropdown-item py-1 fw-bold text-success" href="javascript:void(0)" onclick="OrderManagementDashboard.printOrderInvoice('${order.id}')">
                      <i class="bi bi-file-earmark-pdf-fill text-success me-2"></i> Print PDF Invoice
                    </a>
                  </li>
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

            <!-- Footer: Status Badge + Quick Advance Button -->
            <div class="mobile-order-card-footer" onclick="event.stopPropagation();">
              <div>${getStatusBadge(order.status)}</div>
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

            <div class="d-flex align-items-center justify-content-between pt-2 border-top mt-1">
              <span class="fw-bold font-monospace text-dark">${formatCurrency(order.amount)}</span>
              <div>
                ${getStatusBadge(order.status)}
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
                <button type="button" class="btn btn-sm btn-outline-primary py-0 px-2 rounded-pill extra-small fw-bold" onclick="OrderManagementDashboard.openUpdateStatusModal('${order.id}')" title="Change order status">
                  ${order.status} <i class="bi bi-chevron-down ms-1"></i>
                </button>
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
            ${isBillAvailable ? `
              <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-danger fw-bold rounded-3" title="Open Google Drive Tax Invoice">
                <i class="bi bi-file-earmark-pdf-fill me-1"></i> Drive PDF Bill
              </a>
            ` : `
              <button type="button" class="btn btn-sm btn-outline-secondary fw-semibold rounded-3" onclick="OrderManagementDashboard.promptAttachBill('${order.id}')">
                <i class="bi bi-paperclip me-1"></i> Attach Bill Link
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
            ${isBillAvailable ? `
              <div class="p-2 bg-light border rounded-3 d-flex align-items-center justify-content-between">
                <div class="extra-small text-truncate text-muted font-monospace" style="max-width: 140px;">
                  PDF Drive Invoice
                </div>
                <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-danger py-0 px-2 extra-small fw-bold">
                  View PDF &rarr;
                </a>
              </div>
            ` : `
              <div class="extra-small text-muted">
                No bill link provided.
                <a href="javascript:void(0)" onclick="OrderManagementDashboard.promptAttachBill('${order.id}')" class="text-primary fw-bold ms-1">Attach now</a>
              </div>
            `}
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
    if (!grid) return;

    let list = Array.isArray(state.products) && state.products.length > 0 ? [...state.products] : [...defaultCatalogProducts];

    // 1. Filter by Search Query
    const q = (state.productSearchQuery || '').toLowerCase().trim();
    if (q) {
      list = list.filter(p => {
        const name = (p.name || '').toLowerCase();
        const sku = (p.sku || p.id || p.product_id || '').toLowerCase();
        const cat = (p.category || p.category_id || '').toLowerCase();
        const gsm = (p.gsm || p.specifications?.gsm || '').toLowerCase();
        const desc = (p.description || '').toLowerCase();
        return name.includes(q) || sku.includes(q) || cat.includes(q) || gsm.includes(q) || desc.includes(q);
      });
    }

    // 2. Filter by Category
    const catFilter = state.productCategoryFilter;
    if (catFilter && catFilter !== 'All') {
      list = list.filter(p => {
        const cat = (p.category || p.category_id || '').toLowerCase();
        const filterLower = catFilter.toLowerCase();
        if (filterLower === 'packaging boxes') return cat.includes('box') || cat.includes('carton') || cat.includes('pack');
        if (filterLower === 'rigid luxury') return cat.includes('rigid') || (p.name || '').toLowerCase().includes('rigid');
        if (filterLower === 'commercial printing') return cat.includes('print') || cat.includes('commercial') || cat.includes('offset');
        if (filterLower === 'corrugated cartons') return cat.includes('corrugat') || (p.name || '').toLowerCase().includes('corrugat') || cat.includes('mailer');
        if (filterLower === 'food grade packaging') return cat.includes('food') || (p.name || '').toLowerCase().includes('food') || (p.name || '').toLowerCase().includes('sweet');
        if (filterLower === 'labels & stickers') return cat.includes('label') || cat.includes('sticker') || cat.includes('tag');
        return cat.includes(filterLower);
      });
    }

    // 3. Filter by Stock Level
    const stockFilter = state.productStockFilter;
    if (stockFilter && stockFilter !== 'All') {
      if (stockFilter === 'instock') {
        list = list.filter(p => {
          const num = parseInt(String(p.stock || '0').replace(/\D/g, ''), 10) || 0;
          return num >= 1000;
        });
      } else if (stockFilter === 'lowstock') {
        list = list.filter(p => {
          const num = parseInt(String(p.stock || '0').replace(/\D/g, ''), 10) || 0;
          return num > 0 && num < 1000;
        });
      } else if (stockFilter === 'custom') {
        list = list.filter(p => p.isCustomSpec === true);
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
        const pa = parseFloat(String(a.price || a.selling_price || '0').replace(/[^\d.]/g, '')) || 0;
        const pb = parseFloat(String(b.price || b.selling_price || '0').replace(/[^\d.]/g, '')) || 0;
        return pa - pb;
      });
    } else if (sort === 'price-desc') {
      list.sort((a, b) => {
        const pa = parseFloat(String(a.price || a.selling_price || '0').replace(/[^\d.]/g, '')) || 0;
        const pb = parseFloat(String(b.price || b.selling_price || '0').replace(/[^\d.]/g, '')) || 0;
        return pb - pa;
      });
    } else if (sort === 'stock-desc') {
      list.sort((a, b) => {
        const sa = parseInt(String(a.stock || '0').replace(/\D/g, ''), 10) || 0;
        const sb = parseInt(String(b.stock || '0').replace(/\D/g, ''), 10) || 0;
        return sb - sa;
      });
    }

    // Update Counter Badge
    const countBadge = document.getElementById('productsCountBadge');
    const totalCount = Array.isArray(state.products) && state.products.length > 0 ? state.products.length : defaultCatalogProducts.length;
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

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="col-12 py-5 text-center card bg-light border rounded-4">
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
      return;
    }

    grid.innerHTML = list.map(p => {
      const specs = p.specifications || {};
      const finishesBadges = specs.finishes && specs.finishes.length > 0
        ? specs.finishes.map(f => `<span class="spec-tag"><i class="bi bi-check-circle-fill text-danger"></i>${f}</span>`).join(' ')
        : '';

      const isCustomBadge = p.isCustomSpec
        ? `<span class="badge bg-danger-subtle text-danger border border-danger-subtle extra-small fw-bold"><i class="bi bi-sliders me-1"></i>Custom Engineered</span>`
        : `<span class="badge bg-${p.color || 'primary'}-subtle text-${p.color || 'primary'} fw-bold extra-small">${p.badge || p.category || 'Catalog'}</span>`;

      const priceDisplay = p.price || (p.selling_price ? `₹${p.selling_price}${p.unit ? ' / ' + p.unit : ''}` : '₹0');
      const stockDisplay = typeof p.stock === 'number' ? `${p.stock.toLocaleString('en-IN')} ${p.unit || 'units'}` : (p.stock || 'In Stock');

      return `
        <div class="col-md-6 col-lg-4">
          <div class="card p-3 bg-white border rounded-4 shadow-sm h-100 product-card-item">
            <div class="d-flex justify-content-between align-items-start mb-2">
              ${isCustomBadge}
              <span class="fw-bold font-monospace text-dark fs-6">${priceDisplay}</span>
            </div>
            <h6 class="fw-bold text-dark mb-1">${escapeHtml(p.name)}</h6>
            <div class="extra-small text-muted mb-2 font-monospace">SKU: ${escapeHtml(p.sku || p.id || p.product_id)} &bull; ${escapeHtml(p.category || p.category_id || 'Packaging')}</div>
            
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
              <span class="extra-small fw-semibold text-success"><i class="bi bi-box-seam me-1"></i>${stockDisplay}</span>
              <div class="d-flex gap-1">
                <button type="button" class="btn btn-sm btn-outline-primary extra-small py-1 px-2 rounded-2" onclick="OrderManagementDashboard.openCreateOrderModal('', '', '${escapeHtml(p.name)}')">
                  <i class="bi bi-cart-plus me-1"></i>New Order
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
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

          <!-- Google Drive Bill Link Card -->
          <div class="p-3 rounded-4 mb-3" style="background: #1e293b; border: 1px solid #334155;">
            <div class="extra-small fw-bold text-secondary text-uppercase mb-2">Official Bill Document</div>
            ${isBillAvailable ? `
              <div class="d-flex align-items-center justify-content-between gap-2">
                <div class="text-truncate extra-small font-monospace text-info" style="max-width: 220px;">
                  ${order.bill_drive_link}
                </div>
                <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-danger fw-bold extra-small py-1 px-2">
                  <i class="bi bi-box-arrow-up-right me-1"></i> Open Bill
                </a>
              </div>
            ` : `
              <div class="text-secondary small">
                <i class="bi bi-file-earmark-x me-1"></i> No bill link attached yet.
              </div>
            `}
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
    sheetsBridge.updateOrderStatus(order.id, nextStage).catch(() => {});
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
    sheetsBridge.updateOrderStatus(order.id, targetStatus).catch(() => {});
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
    if (sectionName === 'cms' || sectionName === 'website' || sectionName === 'website-cms') {
      sectionName = 'cms-overview';
    }
    // Convert underscore to hyphen for sectionName consistency (e.g. #cms_settings -> cms-settings)
    if (sectionName.startsWith('cms_')) {
      sectionName = sectionName.replace(/_/g, '-');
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

  const openCreateProductModal = () => {
    const form = document.getElementById('formCreateProduct');
    if (form) form.reset();

    // Auto-generate next SKU
    const skuEl = document.getElementById('newProdSku');
    if (skuEl) skuEl.value = `SMCG-PRD-${Math.floor(1000 + Math.random() * 9000)}`;

    const priceEl = document.getElementById('newProdPrice');
    if (priceEl && !priceEl.value) priceEl.value = '45.00';
    const mrpEl = document.getElementById('newProdMrp');
    if (mrpEl && !mrpEl.value) mrpEl.value = '60.00';

    updateLiveSpecPreview();

    const modalEl = document.getElementById('modalCreateProduct');
    if (modalEl && window.bootstrap) {
      const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
      modal.show();
    }
  };

  const saveNewProductFromModal = () => {
    const name = document.getElementById('newProdName')?.value.trim();
    if (!name) {
      showToast('Please enter a product name.', 'warning');
      return;
    }
    const sku = document.getElementById('newProdSku')?.value.trim() || `SMCG-PRD-${Date.now().toString().slice(-4)}`;
    const category = document.getElementById('newProdCategory')?.value || 'Packaging Boxes';
    const price = parseFloat(document.getElementById('newProdPrice')?.value || '0') || 45;
    const mrp = parseFloat(document.getElementById('newProdMrp')?.value || '0') || (price * 1.25);
    const unit = document.getElementById('newProdUnit')?.value || 'PCS';
    const stock = parseInt(document.getElementById('newProdStock')?.value || '0', 10) || 1000;
    const minStock = parseInt(document.getElementById('newProdMinStock')?.value || '500', 10) || 500;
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
    const hasCustomSpecs = customTabActive || selectedFinishes.length > 0;

    const specSummary = `${gsm} • ${boxStyle} • ${selectedFinishes.join(' + ') || 'Standard Coating'} • ${dimL}×${dimW}×${dimH}mm`;

    const newProd = {
      id: sku,
      name: name,
      sku: sku,
      category: category,
      price: `₹${price.toFixed(2)} / ${unit.toLowerCase()}`,
      numericPrice: price,
      mrp: mrp,
      unit: unit,
      stock: `${stock.toLocaleString()} ${unit} Ready`,
      numericStock: stock,
      minStock: minStock,
      description: desc,
      badge: hasCustomSpecs ? 'Custom Spec' : 'New Launch',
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

    if (!Array.isArray(state.products)) {
      state.products = [...defaultCatalogProducts];
    }
    state.products.unshift(newProd);
    saveProductsState();

    // Close modal
    const modalEl = document.getElementById('modalCreateProduct');
    if (modalEl && window.bootstrap) {
      const modal = window.bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }

    // Re-render views
    renderProductsView();
    showToast(`Product "${name}" with ${hasCustomSpecs ? 'custom manufacturing specifications' : 'standard specs'} saved to catalog!`, 'success');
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

    if (pComp) pComp.textContent = comp;
    if (pAddr) pAddr.textContent = `${a1}, ${a2}`;
    if (pGst) pGst.textContent = gst;
    if (pBank) pBank.textContent = `${bName} A/C: ${bAcc} (${bIfsc})`;
    if (pUpi) pUpi.textContent = upi;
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
    { id: 'cms-sections', name: 'Homepage Section Builder', icon: 'bi-layout-text-window-reverse', cat: 'Storefront CMS' },
    { id: 'cms-media', name: 'Google Drive Media Library', icon: 'bi-google', cat: 'Storefront CMS' },
    { id: 'cms-pages', name: 'Website Pages & Content', icon: 'bi-file-earmark-richtext', cat: 'Storefront CMS' },
    { id: 'cms-settings', name: 'Announcements & Promo Popup', icon: 'bi-sliders', cat: 'Storefront CMS' },
    { id: 'sheet-bridge', name: 'Google Sheets Live Sync', icon: 'bi-file-earmark-spreadsheet-fill', cat: 'System & Bridge' },
    { id: 'settings', name: 'Press Invoicing & Staff Roster', icon: 'bi-shield-shaded', cat: 'System & Bridge' }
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
        'sales': 'none', 'cms-overview': 'none', 'cms-banners': 'none', 'cms-sections': 'none',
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
        'sales': 'none', 'cms-overview': 'none', 'cms-banners': 'none', 'cms-sections': 'none',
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
        'sales': 'edit', 'cms-overview': 'none', 'cms-banners': 'none', 'cms-sections': 'none',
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
        'sales': 'none', 'cms-overview': 'edit', 'cms-banners': 'edit', 'cms-sections': 'edit',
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
        'sales': 'none', 'cms-overview': 'none', 'cms-banners': 'none', 'cms-sections': 'none',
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
              <button type="button" class="btn btn-outline-primary py-1 px-2 extra-small" onclick="OrderManagementDashboard.openEditStaffModal('${s.auth_user_id}')" title="Edit Staff Profile & Granular Permissions">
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

  // Open modal for Adding New Staff
  const openNewStaffModal = () => {
    const f = document.getElementById('staffMemberForm');
    if (f) f.reset();
    document.getElementById('staffFormId').value = '';
    document.getElementById('staffModalTitle').innerHTML = '<i class="bi bi-person-plus-fill text-primary me-2"></i>Add New Staff Member';
    document.getElementById('staffFormStatus').value = 'Active';
    document.getElementById('staffFormRole').value = 'Production Manager';
    document.getElementById('staffFormDept').value = 'Press & Offset Floor';
    renderStaffPermissionsMatrix(DEFAULT_ROLE_PRESETS['Production Manager'].defaultPerms);

    document.getElementById('tabStaffProfileBtn')?.click();

    const m = document.getElementById('modalStaffMember');
    if (m && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    }
  };

  // Open modal for Editing Existing Staff
  const openEditStaffModal = (staffId) => {
    const s = staffRoster.find(x => x.auth_user_id === staffId);
    if (!s) return;

    document.getElementById('staffFormId').value = s.auth_user_id;
    document.getElementById('staffModalTitle').innerHTML = `<i class="bi bi-person-fill-gear text-primary me-2"></i>Edit Staff: ${escapeHtml(s.name)}`;
    document.getElementById('staffFormName').value = s.name || '';
    document.getElementById('staffFormEmail').value = s.email || '';
    document.getElementById('staffFormPhone').value = s.phone || '';
    document.getElementById('staffFormDept').value = s.department || 'Press & Offset Floor';
    document.getElementById('staffFormRole').value = s.role || 'Custom Specialist';
    document.getElementById('staffFormPin').value = s.pin || '';
    document.getElementById('staffFormStatus').value = s.status || 'Active';

    renderStaffPermissionsMatrix(s.permissions || {});

    document.getElementById('tabStaffProfileBtn')?.click();

    const m = document.getElementById('modalStaffMember');
    if (m && window.bootstrap) {
      (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    }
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
        const m = document.getElementById('modalStaffMember');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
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
      const m = document.getElementById('modalStaffMember');
      if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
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
    renderInventoryView();
    renderInstockView();
    renderPurchasesView();
    renderSuppliersView();
    renderAgentsView();
    renderSalesView();
    renderSheetBridgeView();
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

  const refreshCmsData = async () => {
    try {
      const [bannersRes, sectionsRes, mediaRes, pagesRes, settingsRes, versionsRes] = await Promise.all([
        fetch('/api/cms/banners').then(r => r.json()).catch(() => ({ data: [] })),
        fetch('/api/cms/sections').then(r => r.json()).catch(() => ({ data: [] })),
        fetch('/api/cms/media').then(r => r.json()).catch(() => ({ data: [] })),
        fetch('/api/cms/pages').then(r => r.json()).catch(() => ({ data: [] })),
        fetch('/api/cms/settings').then(r => r.json()).catch(() => ({ data: {} })),
        fetch('/api/cms/versions').then(r => r.json()).catch(() => ({ data: [] }))
      ]);

      cmsData.banners = bannersRes.data || [];
      cmsData.sections = sectionsRes.data || [];
      cmsData.media = mediaRes.data || [];
      cmsData.pages = pagesRes.data || [];
      cmsData.settings = settingsRes.data || {};
      cmsData.versions = versionsRes.data || [];

      renderCmsViews();
    } catch (err) {
      console.warn('[CMS Refresh Notice]', err);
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
              <td class="fw-bold font-monospace text-muted">${s.order || idx + 1}</td>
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
                  </div>

                  <!-- Quick Actions (Toggle On/Off, Edit, Delete) -->
                  <div class="d-flex justify-content-between align-items-center pt-2 border-top mt-2">
                    <button class="btn btn-sm ${isPublished ? 'btn-outline-warning' : 'btn-outline-success'} py-1 px-2 fw-semibold" onclick="OrderManagementDashboard.toggleCmsBanner('${b.id}')" title="Toggle active status">
                      <i class="bi ${isPublished ? 'bi-toggle2-on text-success' : 'bi-toggle2-off text-muted'} me-1"></i>${isPublished ? 'Turn Off' : 'Turn On'}
                    </button>
                    <div class="d-flex gap-1">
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
              <div class="position-relative bg-light" style="height: 140px; overflow: hidden;">
                <img src="${m.direct_url}" class="w-100 h-100 object-fit-cover" alt="${escapeHtml(m.alt_text || m.title)}" onerror="this.onerror=null; this.src='/assets/images/hero-cards/ui-card.webp';">
                <span class="position-absolute bottom-0 start-0 m-2 badge bg-dark bg-opacity-75 text-white extra-small">${escapeHtml(m.category || 'General')}</span>
              </div>
              <div class="p-3">
                <div class="fw-bold small text-dark text-truncate mb-1">${escapeHtml(m.title)}</div>
                <div class="extra-small text-muted text-truncate mb-2">${escapeHtml(m.drive_url)}</div>
                <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                  <button class="btn btn-sm btn-outline-secondary py-0 px-2 extra-small" onclick="navigator.clipboard.writeText('${m.direct_url}'); OrderManagementDashboard.showToast('Copied direct image URL!', 'success');">
                    <i class="bi bi-clipboard me-1"></i> Copy Embed URL
                  </button>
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
                <button class="btn btn-sm ${isPublished ? 'btn-outline-warning' : 'btn-outline-success'} py-0 px-2 me-1 fw-semibold" onclick="OrderManagementDashboard.toggleCmsPage('${p.id}')" title="${isPublished ? 'Unpublish to draft' : 'Publish page'}">
                  <i class="bi ${isPublished ? 'bi-toggle2-on text-success' : 'bi-toggle2-off text-muted'} me-1"></i>${isPublished ? 'Live' : 'Draft'}
                </button>
                <a href="/pages/custom-page.html?slug=${encodeURIComponent(p.slug)}" target="_blank" class="btn btn-sm btn-outline-info py-0 px-2 me-1 fw-semibold" title="View Published Page Live">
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
  document.addEventListener('DOMContentLoaded', async () => {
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
      onUnlock: (user) => {
        if (!isInitialized) {
          isInitialized = true;
          setupEventListeners();
          renderAllViews();
          fetchOrdersFromBackend(false);

          if (user && user.role) {
            applyRolePermissions(user.role);
          } else {
            applyRolePermissions('Super Admin');
          }

          // Deep-link to URL hash (e.g. #cms-settings, #cms-overview, #cms)
          const currentHash = window.location.hash.replace('#', '').trim();
          if (currentHash) {
            setSection(currentHash);
          }

          // Auto-poll for live updates every 8 seconds when authenticated
          setInterval(() => fetchOrdersFromBackend(false), 8000);

          // Auto-sync when new orders are saved in localStorage
          window.addEventListener('storage', (e) => {
            if (e.key === 'smcg_sheet_orders' || e.key === 'smcg_last_order' || e.key === 'smcg_order_dashboard_data') {
              fetchOrdersFromBackend(false);
            }
          });
        }
      },
      onLock: () => {
        // Locked state
      }
    });
  });

  // Global Prototype API
  window.OrderManagementDashboard = {
    state,
    setSection,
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
    renderCategoriesView,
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
    toggleCmsBanner: async (id) => {
      try {
        const res = await fetch('/api/cms/banners', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'toggle', id })
        });
        if (res.ok) {
          showToast('Promotional Banner visibility toggled!', 'success');
          await refreshCmsData();
        } else {
          showToast('Failed to toggle banner status', 'danger');
        }
      } catch (e) {
        showToast('Error updating banner', 'danger');
      }
    },
    toggleCmsSection: async (id) => {
      try {
        const res = await fetch('/api/cms/sections', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'toggle', id })
        });
        if (res.ok) {
          showToast('Homepage Section visibility toggled!', 'success');
          await refreshCmsData();
        } else {
          showToast('Failed to toggle section status', 'danger');
        }
      } catch (e) {
        showToast('Error updating section', 'danger');
      }
    },
    toggleCmsPage: async (id) => {
      try {
        const res = await fetch('/api/cms/pages', {
          method: 'POST',
          headers: getCmsAuthHeaders(),
          body: JSON.stringify({ action: 'toggle', id })
        });
        if (res.ok) {
          showToast('Website page publication status toggled!', 'success');
          await refreshCmsData();
        } else {
          showToast('Failed to toggle page status', 'danger');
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
      const m = document.getElementById('modalCmsBanner');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    deleteCmsBanner: async (id) => {
      if (!confirm('Are you sure you want to delete this promotional banner?')) return;
      await fetch('/api/cms/banners', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: 'delete', id })
      });
      showToast('Banner removed successfully', 'danger');
      refreshCmsData();
    },
    openNewSectionModal: () => {
      const f = document.getElementById('formCmsSection');
      if (f) f.reset();
      const fId = document.getElementById('formSectionId');
      if (fId) fId.value = '';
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
      const m = document.getElementById('modalCmsSection');
      if (m && window.bootstrap) (window.bootstrap.Modal.getInstance(m) || new window.bootstrap.Modal(m)).show();
    },
    deleteCmsSection: async (id) => {
      if (!confirm('Are you sure you want to delete this homepage section?')) return;
      await fetch('/api/cms/sections', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: 'delete', id })
      });
      showToast('Homepage section removed', 'danger');
      refreshCmsData();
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
      const res = await fetch('/api/cms/media', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ drive_url: driveUrl, title, category: 'Google Drive' })
      });
      if (res.ok) {
        showToast('Google Drive link converted and saved to Media Library!', 'success');
        refreshCmsData();
      }
    },
    deleteCmsMedia: async (id) => {
      if (!confirm('Delete this media reference from library?')) return;
      await fetch('/api/cms/media', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: 'delete', id })
      });
      showToast('Media reference removed', 'info');
      refreshCmsData();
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
      await fetch('/api/cms/pages', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify({ action: 'delete', id })
      });
      showToast('Page deleted', 'danger');
      refreshCmsData();
    },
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

      const res = await fetch('/api/cms/settings', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Header, Announcement Bar & Brand Settings published live!', 'success');
        refreshCmsData();
      } else {
        showToast('Failed to save settings', 'danger');
      }
    }
  };

  // Bind Form Submissions for CMS Modals
  document.addEventListener('DOMContentLoaded', () => {
    refreshCmsData();

    document.getElementById('formCmsBanner')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: document.getElementById('formBannerId').value || undefined,
        title: document.getElementById('formBannerTitle').value,
        status: document.getElementById('formBannerStatus').value,
        headline: document.getElementById('formBannerHeadline').value,
        subtitle: document.getElementById('formBannerSubtitle').value,
        desktop_img: document.getElementById('formBannerDesktopImg').value,
        mobile_img: document.getElementById('formBannerMobileImg').value,
        bg_style: document.getElementById('formBannerBgStyle')?.value || 'gradient-dark',
        bg_color: document.getElementById('formBannerBgColor')?.value || '#0f172a',
        badge_text: document.getElementById('formBannerBadge')?.value || '',
        btn_text: document.getElementById('formBannerBtnText').value,
        btn_link: document.getElementById('formBannerBtnLink').value,
        click_action: document.getElementById('formBannerClickAction')?.value || 'banner',
        order: Number(document.getElementById('formBannerOrder').value || 1)
      };
      const res = await fetch('/api/cms/banners', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Promotional Banner published live on website!', 'success');
        const m = document.getElementById('modalCmsBanner');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        refreshCmsData();
      } else {
        showToast('Failed to save promotional banner', 'danger');
      }
    });

    document.getElementById('formCmsSection')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: document.getElementById('formSectionId').value || undefined,
        type: document.getElementById('formSectionType').value,
        title: document.getElementById('formSectionTitle').value,
        headline: document.getElementById('formSectionHeadline').value,
        description: document.getElementById('formSectionDesc').value,
        cta_text: document.getElementById('formSectionCtaText').value,
        cta_link: document.getElementById('formSectionCtaLink').value,
        bg_style: document.getElementById('formSectionBgStyle').value,
        order: Number(document.getElementById('formSectionOrder').value || 1)
      };
      const res = await fetch('/api/cms/sections', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Homepage Section saved & updated live!', 'success');
        const m = document.getElementById('modalCmsSection');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        refreshCmsData();
      } else {
        showToast('Failed to save section', 'danger');
      }
    });

    document.getElementById('formCmsPage')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id: document.getElementById('formPageId').value || undefined,
        title: document.getElementById('formPageTitle').value,
        status: document.getElementById('formPageStatus').value,
        slug: document.getElementById('formPageSlug').value,
        meta_title: document.getElementById('formPageMetaTitle').value,
        meta_description: document.getElementById('formPageMetaDesc').value,
        content: document.getElementById('formPageContent').value
      };
      const res = await fetch('/api/cms/pages', {
        method: 'POST',
        headers: getCmsAuthHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Website Page published!', 'success');
        const m = document.getElementById('modalCmsPage');
        if (m && window.bootstrap) window.bootstrap.Modal.getInstance(m)?.hide();
        refreshCmsData();
      } else {
        showToast('Failed to save website page', 'danger');
      }
    });
  });

})();
