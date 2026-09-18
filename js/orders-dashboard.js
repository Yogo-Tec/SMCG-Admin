// Order Management Dashboard Prototype Logic & Mock Data
// Sri Mahavishnu Colour Graphicz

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

  const calculateRemaining = (expDateStr, status) => {
    if (!expDateStr) return { text: 'Not Scheduled', type: 'secondary', days: 999 };
    if (status === 'Completed' || status === 'Delivered') {
      return { text: 'Completed On Time', type: 'success', days: 0 };
    }
    if (status === 'Order Cancelled') {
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

  // Realistic mock data matching exact requested initial counts:
  // New: 12, Normal Job: 8, Urgent Job: 4, High Priority: 2, Overdue: 3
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
      orderDate: formatDate(addDays(now, -2)),
      expectedDeliveryDate: formatDate(addDays(now, 4)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1K2L3M4N5O6P7Q-sample-bill-1002/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1607344645866-009c320b5ab8?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1003',
      customer: 'Apex Fireworks Sivakasi',
      phone: '+91 94422 10984',
      email: 'production@apexfireworks.com',
      address: 'Plot 7A, SIDCO Industrial Estate, Sivakasi - 626189',
      jobDescription: 'High-Gloss Offset Match Box Outer Sleeves & Sparkler Display Cases',
      category: 'Match & Cracker Boxes',
      quantity: 50000,
      orderDate: formatDate(addDays(now, -5)),
      expectedDeliveryDate: formatDate(addDays(now, -2)), // Overdue
      priority: 'High Priority',
      status: 'New',
      assignedStaff: 'Anand Kumar',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1004',
      customer: 'Green Leaf Agro Spices',
      phone: '+91 84382 77192',
      email: 'contact@greenleafspices.com',
      address: '112, Bypass Road, Virudhunagar - 626001',
      jobDescription: '3-Layer Metalized Pouches for Spices (250g) with Spot UV',
      category: 'Flexible Packaging',
      quantity: 12000,
      orderDate: formatDate(addDays(now, -1)),
      expectedDeliveryDate: formatDate(addDays(now, 7)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Suresh Babu',
      bill_drive_link: 'https://drive.google.com/file/d/1X9Y8Z7A6B5C4D-sample-bill-1004/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1005',
      customer: 'Aura Botanicals Organics',
      phone: '+91 99440 22331',
      email: 'support@aurabotanicals.com',
      address: '5th Cross, Gandhi Nagar, Madurai, Tamil Nadu - 625020',
      jobDescription: 'Luxury Cosmetic Dropper Cartons with Soft-Touch Matte & Rose Gold Foil',
      category: 'Cosmetic Cartons',
      quantity: 3500,
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 3)),
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Venkatesh S.',
      bill_drive_link: 'https://drive.google.com/file/d/1D9E8F7G6H5I4J-sample-bill-1005/view',
      referenceImages: [
        'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500&auto=format&fit=crop&q=80'
      ],
      dispatch: null
    },
    {
      id: 'ORD-2026-1006',
      customer: 'Meenakshi Mission Hospital',
      phone: '+91 97890 33411',
      email: 'procurement@meenakshimission.org',
      address: 'Lake Area, Melur Road, Madurai - 625107',
      jobDescription: 'Patient Case Files, Prescriptions & Multifold Health Brochures',
      category: 'Commercial Stationery',
      quantity: 20000,
      orderDate: formatDate(addDays(now, -3)),
      expectedDeliveryDate: formatDate(addDays(now, -1)), // Overdue
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1007',
      customer: 'Velocity Sports Apparel',
      phone: '+91 98433 11899',
      email: 'ops@velocitysports.in',
      address: '14/2 Avinashi Road, Tirupur, Tamil Nadu - 641603',
      jobDescription: 'Custom Corrugated E-Commerce Mailer Boxes with Interior Color Print',
      category: 'Shipping Boxes',
      quantity: 4000,
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 10)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1V3W2X1Y9Z8A7B-sample-bill-1007/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1008',
      customer: 'Sivakasi Rotary Club',
      phone: '+91 94431 66200',
      email: 'secretary@rotarysivakasi.org',
      address: 'Rotary Community Hall, P.K.N Road, Sivakasi - 626189',
      jobDescription: 'Silver Jubilee Annual Souvenir Hardcover Book (160 pages)',
      category: 'Books & Souvenirs',
      quantity: 1200,
      orderDate: formatDate(addDays(now, -1)),
      expectedDeliveryDate: formatDate(addDays(now, 7)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Anand Kumar',
      bill_drive_link: 'https://drive.google.com/file/d/1S5T4U3V2W1X-sample-bill-1008/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1009',
      customer: 'Royal Heritage Jewelry',
      phone: '+91 98425 44332',
      email: 'royalheritage@gmail.com',
      address: '77, South Masi Street, Madurai - 625001',
      jobDescription: 'Premium Velvet Lined Rigid Ring & Bangle Boxes with Hot Foil Seal',
      category: 'Luxury Boxes',
      quantity: 800,
      orderDate: formatDate(addDays(now, -4)),
      expectedDeliveryDate: formatDate(addDays(now, -1)), // Overdue
      priority: 'High Priority',
      status: 'New',
      assignedStaff: 'Venkatesh S.',
      bill_drive_link: 'https://drive.google.com/file/d/1R8S7T6U5V4W-sample-bill-1009/view',
      referenceImages: [],
      dispatch: null
    },
    {
      id: 'ORD-2026-1010',
      customer: 'Kaveri Coffee Roasters',
      phone: '+91 84382 12093',
      email: 'kaveri@coffeeroasters.com',
      address: 'Main Bazaar, Bodinayakanur, Theni - 625513',
      jobDescription: 'Kraft Paper Coffee Pouches with Degassing Valve & Dieline Label',
      category: 'Flexible Packaging',
      quantity: 6000,
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 4)),
      priority: 'Normal Job',
      status: 'New',
      assignedStaff: 'Suresh Babu',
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
      category: 'Shipping Boxes',
      quantity: 3000,
      orderDate: formatDate(addDays(now, 0)),
      expectedDeliveryDate: formatDate(addDays(now, 3)),
      priority: 'Urgent Job',
      status: 'New',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1A9B8C7D6E5F-sample-bill-1012/view',
      referenceImages: [],
      dispatch: null
    },

    // In-Production Orders (Processing, Printing, Finishing, Completed, Cancelled)
    {
      id: 'ORD-2026-1013',
      customer: 'Thirumalai Diary Products',
      phone: '+91 94431 22910',
      email: 'marketing@thirumalaidairy.com',
      address: '88, Tirunelveli High Road, Sankarankovil - 627756',
      jobDescription: 'Ghee & Butter Duplex Folding Cartons with Food-Grade Poly Coating',
      category: 'Food Cartons',
      quantity: 15000,
      orderDate: formatDate(addDays(now, -3)),
      expectedDeliveryDate: formatDate(addDays(now, 2)),
      priority: 'Normal Job',
      status: 'Processing',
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
      orderDate: formatDate(addDays(now, -4)),
      expectedDeliveryDate: formatDate(addDays(now, 1)),
      priority: 'Urgent Job',
      status: 'Printing',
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
      category: 'Cosmetic Cartons',
      quantity: 10000,
      orderDate: formatDate(addDays(now, -5)),
      expectedDeliveryDate: formatDate(addDays(now, 1)),
      priority: 'Normal Job',
      status: 'Finishing',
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
      orderDate: formatDate(addDays(now, -6)),
      expectedDeliveryDate: formatDate(addDays(now, 0)),
      priority: 'Normal Job',
      status: 'Completed',
      assignedStaff: 'Murugan P.',
      bill_drive_link: 'https://drive.google.com/file/d/1M5N4O3P2Q1R-sample-bill-1016/view',
      referenceImages: [],
      dispatch: {
        method: 'Transport',
        companyName: 'VRL Logistics & Transport',
        trackingNumber: 'VRL-MDU-882109',
        dispatchDate: formatDate(now),
        parcelQuantity: 24,
        parcelPhotoUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400&auto=format&fit=crop&q=80',
        receiptNumber: 'LR-99214',
        receiptImageUrl: 'https://images.unsplash.com/photo-1607344645866-009c320b5ab8?w=400&auto=format&fit=crop&q=80',
        details: 'Driver contact: Murugesan (+91 94430 11223), Vehicle: TN-67-AB-4412',
        remarks: 'Handle with care. Full consignment pre-checked and barcode tagged.',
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
      orderDate: formatDate(addDays(now, -7)),
      expectedDeliveryDate: formatDate(addDays(now, -1)),
      priority: 'High Priority',
      status: 'Completed',
      assignedStaff: 'Suresh Babu',
      bill_drive_link: 'https://drive.google.com/file/d/1L4M3N2O1P0Q-sample-bill-1017/view',
      referenceImages: [],
      dispatch: {
        method: 'Courier',
        companyName: 'ST Courier Express',
        trackingNumber: 'ST-99824411',
        dispatchDate: formatDate(addDays(now, -1)),
        parcelQuantity: 8,
        parcelPhotoUrl: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=400&auto=format&fit=crop&q=80',
        receiptNumber: 'ST-EXP-4401',
        receiptImageUrl: '',
        details: 'Sent via Sivakasi Main Branch, target delivery tomorrow noon.',
        remarks: 'Insurance covered for ₹45,000.',
        status: 'Dispatched'
      }
    },
    {
      id: 'ORD-2026-1018',
      customer: 'Prabhat Pharma Labs',
      phone: '+91 98422 33887',
      email: 'orders@prabhatpharma.com',
      address: 'B-12, SIPCOT Industrial Complex, Tuticorin - 628008',
      jobDescription: 'Pharmaceutical Leaflet Inserts & Braille Embossed Syrup Cartons',
      category: 'Pharma Packaging',
      quantity: 25000,
      orderDate: formatDate(addDays(now, -8)),
      expectedDeliveryDate: formatDate(addDays(now, -3)),
      priority: 'Normal Job',
      status: 'Dispatch',
      assignedStaff: 'Karthik Raja',
      bill_drive_link: 'https://drive.google.com/file/d/1K3L2M1N0O9P-sample-bill-1018/view',
      referenceImages: [],
      dispatch: {
        method: 'Transport',
        companyName: 'ABT Parcel Service',
        trackingNumber: 'ABT-TUT-77124',
        dispatchDate: formatDate(addDays(now, -2)),
        parcelQuantity: 15,
        parcelPhotoUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=400&auto=format&fit=crop&q=80',
        receiptNumber: 'ABT-88192',
        receiptImageUrl: '',
        details: 'Tuticorin direct delivery vehicle TN-69-D-5501',
        remarks: 'Delivered to warehouse loading dock A.',
        status: 'Delivered'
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
      orderDate: formatDate(addDays(now, -9)),
      expectedDeliveryDate: formatDate(addDays(now, -4)),
      priority: 'Normal Job',
      status: 'Order Cancelled',
      assignedStaff: 'Anand Kumar',
      bill_drive_link: '',
      referenceImages: [],
      dispatch: null
    }
  ];

  // Application State
  const state = {
    orders: JSON.parse(localStorage.getItem('smcg_order_dashboard_data') || 'null') || initialOrders,
    currentSection: 'dashboard', // dashboard | orders | production | completed | dispatch | cancelled | reports | settings
    activeFilter: 'New', // 'New' | 'Normal Job' | 'Urgent Job' | 'High Priority' | 'Overdue' | 'All'
    searchQuery: '',
    selectedOrderId: null,
    editingOrderId: null,
    assigningDeliveryOrderId: null,
    updatingStatusOrderId: null,
    dispatchingOrderId: null,
    printingReceiptOrderId: null
  };

  const saveState = () => {
    try {
      localStorage.setItem('smcg_order_dashboard_data', JSON.stringify(state.orders));
    } catch (e) {
      console.warn('Storage quota exceeded:', e);
    }
  };

  // Toast Notification System
  const showToast = (message, type = 'success') => {
    let container = document.getElementById('dashboardToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'dashboardToastContainer';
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
        <div class="toast-body d-flex align-items-center gap-2 fw-semibold" style="font-size: 0.92rem;">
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

  // Compute live filter counts
  const computeFilterCounts = () => {
    let newCount = 0;
    let normalCount = 0;
    let urgentCount = 0;
    let highPriorityCount = 0;
    let overdueCount = 0;

    state.orders.forEach(o => {
      // New orders count
      if (o.status === 'New') {
        newCount++;
      }

      // Priority counts (across all active jobs)
      if (o.priority === 'Normal Job') normalCount++;
      if (o.priority === 'Urgent Job') urgentCount++;
      if (o.priority === 'High Priority') highPriorityCount++;

      // Overdue: unfinished orders whose delivery date has passed
      if (o.status !== 'Completed' && o.status !== 'Delivered' && o.status !== 'Order Cancelled') {
        const rem = calculateRemaining(o.expectedDeliveryDate, o.status);
        if (rem.type === 'overdue') {
          overdueCount++;
        }
      }
    });

    return { newCount, normalCount, urgentCount, highPriorityCount, overdueCount };
  };

  // Compute live summary card statistics
  const computeSummaryStats = () => {
    let total = state.orders.length;
    let newOrders = 0;
    let processing = 0;
    let printing = 0;
    let finishing = 0;
    let completed = 0;
    let overdue = 0;
    let readyForDispatch = 0;

    state.orders.forEach(o => {
      if (o.status === 'New') newOrders++;
      else if (o.status === 'Processing') processing++;
      else if (o.status === 'Printing') printing++;
      else if (o.status === 'Finishing') finishing++;
      else if (o.status === 'Completed') completed++;

      if (o.status !== 'Completed' && o.status !== 'Delivered' && o.status !== 'Order Cancelled') {
        const rem = calculateRemaining(o.expectedDeliveryDate, o.status);
        if (rem.type === 'overdue') overdue++;
      }

      // Ready for dispatch: completed orders where dispatch status is ready or not yet dispatched
      if (o.status === 'Completed' || o.status === 'Dispatch') {
        if (!o.dispatch || o.dispatch.status === 'Ready for Dispatch') {
          readyForDispatch++;
        }
      }
    });

    return { total, newOrders, processing, printing, finishing, completed, overdue, readyForDispatch };
  };

  // Badge stylers
  const getPriorityBadge = (priority) => {
    if (priority === 'Urgent Job') {
      return `<span class="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning px-2 py-1 fw-bold"><i class="bi bi-lightning-charge-fill me-1"></i>Urgent Job</span>`;
    } else if (priority === 'High Priority') {
      return `<span class="badge rounded-pill bg-danger-subtle text-danger border border-danger px-2 py-1 fw-bold"><i class="bi bi-fire me-1"></i>High Priority</span>`;
    }
    return `<span class="badge rounded-pill bg-primary-subtle text-primary border border-primary-subtle px-2 py-1"><i class="bi bi-clock me-1"></i>Normal Job</span>`;
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'New':
        return `<span class="badge rounded-pill bg-info-subtle text-info-emphasis border border-info px-2 py-1 fw-semibold"><i class="bi bi-asterisk me-1"></i>New</span>`;
      case 'Processing':
        return `<span class="badge rounded-pill bg-primary-subtle text-primary border border-primary px-2 py-1 fw-semibold"><i class="bi bi-gear me-1"></i>Processing</span>`;
      case 'Printing':
        return `<span class="badge rounded-pill bg-indigo-subtle text-indigo border border-indigo px-2 py-1 fw-semibold" style="background:#e0e7ff;color:#4338ca;"><i class="bi bi-printer me-1"></i>Printing</span>`;
      case 'Finishing':
        return `<span class="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning px-2 py-1 fw-semibold"><i class="bi bi-scissors me-1"></i>Finishing</span>`;
      case 'Completed':
        return `<span class="badge rounded-pill bg-success-subtle text-success border border-success px-2 py-1 fw-bold"><i class="bi bi-check2-circle me-1"></i>Completed</span>`;
      case 'Dispatch':
        return `<span class="badge rounded-pill bg-teal-subtle text-teal border border-teal px-2 py-1 fw-semibold" style="background:#ccfbf1;color:#0f766e;"><i class="bi bi-truck me-1"></i>Dispatch</span>`;
      case 'Delivered':
        return `<span class="badge rounded-pill bg-success text-white px-2 py-1 fw-bold"><i class="bi bi-box2-heart-fill me-1"></i>Delivered</span>`;
      case 'Order Cancelled':
        return `<span class="badge rounded-pill bg-secondary-subtle text-secondary border border-secondary px-2 py-1"><i class="bi bi-x-circle me-1"></i>Cancelled</span>`;
      default:
        return `<span class="badge rounded-pill bg-light text-dark border px-2 py-1">${status}</span>`;
    }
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

  // Render Order Production Step Indicator
  const renderProductionStepper = (currentStatus) => {
    const steps = ['New', 'Processing', 'Printing', 'Finishing', 'Completed', 'Dispatch', 'Delivered'];
    if (currentStatus === 'Order Cancelled') {
      return `
        <div class="alert alert-danger d-flex align-items-center gap-2 py-2 mb-3 rounded-3">
          <i class="bi bi-x-circle-fill fs-5"></i>
          <div><strong>Order Cancelled.</strong> This job has been terminated from active production.</div>
        </div>
      `;
    }

    const currentIndex = steps.indexOf(currentStatus);

    return `
      <div class="production-stepper mb-4">
        <div class="d-flex justify-content-between position-relative">
          <div class="stepper-track-bg"></div>
          <div class="stepper-track-fill" style="width: ${Math.max(0, Math.min(100, (currentIndex / (steps.length - 1)) * 100))}%;"></div>
          ${steps.map((step, idx) => {
            const isCompleted = idx < currentIndex;
            const isCurrent = idx === currentIndex;
            const stateClass = isCurrent ? 'step-current' : (isCompleted ? 'step-completed' : 'step-pending');
            const icon = isCompleted ? '<i class="bi bi-check-lg"></i>' : (idx + 1);
            return `
              <div class="stepper-step ${stateClass}">
                <div class="stepper-circle">${icon}</div>
                <div class="stepper-label">${step}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  };

  // Render UI Components
  const renderHeaderBadges = () => {
    const counts = computeFilterCounts();
    const filterEls = {
      'filter-badge-new': counts.newCount,
      'filter-badge-normal': counts.normalCount,
      'filter-badge-urgent': counts.urgentCount,
      'filter-badge-high': counts.highPriorityCount,
      'filter-badge-overdue': counts.overdueCount
    };

    Object.entries(filterEls).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });

    // Also update notification icon badge
    const notifBadge = document.getElementById('headerNotifBadge');
    if (notifBadge) {
      notifBadge.textContent = counts.urgentCount + counts.overdueCount;
    }
  };

  const renderSummaryCards = () => {
    const stats = computeSummaryStats();
    const map = {
      'card-val-total': stats.total,
      'card-val-new': stats.newOrders,
      'card-val-processing': stats.processing,
      'card-val-printing': stats.printing,
      'card-val-finishing': stats.finishing,
      'card-val-completed': stats.completed,
      'card-val-overdue': stats.overdue,
      'card-val-dispatch': stats.readyForDispatch
    };

    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });
  };

  // Filter orders based on section, activeFilter, and searchQuery
  const getVisibleOrders = () => {
    return state.orders.filter(order => {
      // 1. Sidebar Section Constraint
      if (state.currentSection === 'completed') {
        if (order.status !== 'Completed' && order.status !== 'Delivered') return false;
      } else if (state.currentSection === 'cancelled') {
        if (order.status !== 'Order Cancelled') return false;
      } else if (state.currentSection === 'production') {
        if (!['Processing', 'Printing', 'Finishing'].includes(order.status)) return false;
      } else if (state.currentSection === 'dispatch') {
        // Only Completed orders appear in the Dispatch section
        if (order.status !== 'Completed' && order.status !== 'Dispatch') return false;
      }

      // 2. Header Filter Button (Applies when on Dashboard or Orders views)
      if (state.currentSection === 'dashboard' || state.currentSection === 'orders') {
        if (state.activeFilter === 'New' && order.status !== 'New') return false;
        if (state.activeFilter === 'Normal Job' && order.priority !== 'Normal Job') return false;
        if (state.activeFilter === 'Urgent Job' && order.priority !== 'Urgent Job') return false;
        if (state.activeFilter === 'High Priority' && order.priority !== 'High Priority') return false;
        if (state.activeFilter === 'Overdue') {
          if (order.status === 'Completed' || order.status === 'Delivered' || order.status === 'Order Cancelled') return false;
          const rem = calculateRemaining(order.expectedDeliveryDate, order.status);
          if (rem.type !== 'overdue') return false;
        }
      }

      // 3. Search Query Filter
      if (state.searchQuery.trim()) {
        const q = state.searchQuery.toLowerCase().trim();
        const matches =
          order.id.toLowerCase().includes(q) ||
          order.customer.toLowerCase().includes(q) ||
          order.phone.toLowerCase().includes(q) ||
          order.jobDescription.toLowerCase().includes(q) ||
          (order.assignedStaff && order.assignedStaff.toLowerCase().includes(q)) ||
          order.status.toLowerCase().includes(q) ||
          order.priority.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  };

  const renderOrderTable = () => {
    const tableBody = document.getElementById('ordersTableBody');
    const emptyState = document.getElementById('ordersEmptyState');
    const tableCard = document.getElementById('ordersTableContainer');
    const countLabel = document.getElementById('visibleOrderCount');

    if (!tableBody) return;

    const visibleOrders = getVisibleOrders();

    if (countLabel) {
      countLabel.textContent = `${visibleOrders.length} order${visibleOrders.length === 1 ? '' : 's'} displayed`;
    }

    if (visibleOrders.length === 0) {
      tableBody.innerHTML = '';
      if (tableCard) tableCard.classList.add('d-none');
      if (emptyState) emptyState.classList.remove('d-none');
      return;
    }

    if (tableCard) tableCard.classList.remove('d-none');
    if (emptyState) emptyState.classList.add('d-none');

    tableBody.innerHTML = visibleOrders.map(order => {
      const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
      const isBillAvailable = Boolean(order.bill_drive_link && order.bill_drive_link.trim());

      return `
        <tr class="order-row align-middle" data-order-id="${order.id}">
          <td class="ps-3">
            <div class="fw-bold text-dark font-monospace">${order.id}</div>
            <div class="extra-small text-muted">${formatDisplayDate(order.orderDate)}</div>
          </td>
          <td>
            <div class="fw-semibold text-dark">${order.customer}</div>
            <div class="small text-muted d-flex align-items-center gap-1">
              <i class="bi bi-telephone-fill text-secondary extra-small"></i> ${order.phone}
            </div>
          </td>
          <td style="max-width: 260px;">
            <div class="text-truncate-2 small fw-medium text-dark-emphasis" title="${order.jobDescription}">
              ${order.jobDescription}
            </div>
            <div class="extra-small text-muted">Qty: <strong>${Number(order.quantity || 0).toLocaleString()}</strong> units</div>
          </td>
          <td>
            <div class="small fw-semibold text-dark">${formatDisplayDate(order.expectedDeliveryDate)}</div>
            <div class="mt-1">${getRemainingBadge(remaining)}</div>
          </td>
          <td>
            ${getPriorityBadge(order.priority)}
          </td>
          <td>
            ${getStatusBadge(order.status)}
          </td>
          <td>
            <div class="small d-flex align-items-center gap-1">
              <div class="avatar-sm-circle bg-primary-subtle text-primary fw-bold">
                ${(order.assignedStaff || 'Staff').charAt(0)}
              </div>
              <span class="text-secondary small fw-medium">${order.assignedStaff || 'Unassigned'}</span>
            </div>
          </td>
          <td class="text-end pe-3">
            <div class="dropdown">
              <button class="btn btn-sm btn-outline-secondary dropdown-toggle py-1 px-2 rounded-2" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                <i class="bi bi-three-dots-vertical"></i> Actions
              </button>
              <ul class="dropdown-menu dropdown-menu-end shadow-sm border py-2" style="font-size: 0.9rem; min-width: 190px;">
                <li>
                  <a class="dropdown-item py-1 action-view-order" href="javascript:void(0)" data-id="${order.id}">
                    <i class="bi bi-eye text-primary me-2"></i> View Order
                  </a>
                </li>
                <li>
                  <a class="dropdown-item py-1 action-print-order" href="javascript:void(0)" data-id="${order.id}">
                    <i class="bi bi-printer text-dark me-2"></i> Print Order
                  </a>
                </li>
                <li>
                  <a class="dropdown-item py-1 action-edit-order" href="javascript:void(0)" data-id="${order.id}">
                    <i class="bi bi-pencil-square text-info me-2"></i> Edit Order
                  </a>
                </li>
                <li>
                  <a class="dropdown-item py-1 action-assign-delivery" href="javascript:void(0)" data-id="${order.id}">
                    <i class="bi bi-calendar-event text-warning me-2"></i> Assign Delivery Date
                  </a>
                </li>
                <li>
                  <a class="dropdown-item py-1 action-update-status" href="javascript:void(0)" data-id="${order.id}">
                    <i class="bi bi-arrow-repeat text-success me-2"></i> Update Status
                  </a>
                </li>
                <li>
                  ${isBillAvailable ? `
                    <a class="dropdown-item py-1" href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer">
                      <i class="bi bi-file-earmark-pdf text-danger me-2"></i> View Bill
                    </a>
                  ` : `
                    <span class="dropdown-item py-1 text-muted" style="cursor: not-allowed; opacity: 0.65;">
                      <i class="bi bi-file-earmark-x text-muted me-2"></i> Bill not available
                    </span>
                  `}
                </li>
                <li><hr class="dropdown-divider my-1"></li>
                <li>
                  <a class="dropdown-item py-1 text-danger action-delete-order" href="javascript:void(0)" data-id="${order.id}">
                    <i class="bi bi-trash3 me-2"></i> Delete Order
                  </a>
                </li>
              </ul>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    attachRowActionListeners();
  };

  const renderDispatchTable = () => {
    const tableBody = document.getElementById('dispatchTableBody');
    const emptyState = document.getElementById('dispatchEmptyState');
    const tableCard = document.getElementById('dispatchTableContainer');
    const countBadge = document.getElementById('dispatchSectionCount');

    if (!tableBody) return;

    // Only Completed & Dispatch orders appear in Dispatch section
    const dispatchOrders = state.orders.filter(o => o.status === 'Completed' || o.status === 'Dispatch' || o.status === 'Delivered');

    if (countBadge) countBadge.textContent = dispatchOrders.length;

    if (dispatchOrders.length === 0) {
      tableBody.innerHTML = '';
      if (tableCard) tableCard.classList.add('d-none');
      if (emptyState) emptyState.classList.remove('d-none');
      return;
    }

    if (tableCard) tableCard.classList.remove('d-none');
    if (emptyState) emptyState.classList.add('d-none');

    tableBody.innerHTML = dispatchOrders.map(order => {
      const d = order.dispatch || {};
      const dispatchStatus = d.status || 'Ready for Dispatch';
      const parcelQty = d.parcelQuantity || 1;
      const method = d.method || 'Not Selected';

      const statusBadge =
        dispatchStatus === 'Ready for Dispatch' ? '<span class="badge bg-warning-subtle text-warning-emphasis border border-warning rounded-pill px-2 py-1"><i class="bi bi-hourglass-split me-1"></i>Ready for Dispatch</span>' :
        dispatchStatus === 'Dispatched' ? '<span class="badge bg-primary-subtle text-primary border border-primary rounded-pill px-2 py-1"><i class="bi bi-truck me-1"></i>Dispatched</span>' :
        dispatchStatus === 'In Transit' ? '<span class="badge bg-info-subtle text-info border border-info rounded-pill px-2 py-1"><i class="bi bi-arrow-repeat me-1"></i>In Transit</span>' :
        dispatchStatus === 'Delivered' ? '<span class="badge bg-success text-white rounded-pill px-2 py-1"><i class="bi bi-check-circle-fill me-1"></i>Delivered</span>' :
        '<span class="badge bg-danger-subtle text-danger border border-danger rounded-pill px-2 py-1"><i class="bi bi-arrow-return-left me-1"></i>Returned</span>';

      return `
        <tr class="align-middle">
          <td class="ps-3 fw-bold font-monospace text-dark">${order.id}</td>
          <td>
            <div class="fw-semibold text-dark">${order.customer}</div>
            <div class="small text-muted"><i class="bi bi-telephone me-1"></i>${order.phone}</div>
          </td>
          <td style="max-width: 200px;">
            <div class="small text-truncate-2 text-dark-emphasis" title="${order.address}">${order.address}</div>
          </td>
          <td>
            <div class="small fw-medium">${formatDisplayDate(order.orderDate)}</div>
          </td>
          <td>
            <div class="small fw-semibold text-dark">${formatDisplayDate(order.expectedDeliveryDate)}</div>
          </td>
          <td class="text-center">
            <span class="badge bg-light text-dark border px-2 py-1 fw-bold">${parcelQty} Box${parcelQty > 1 ? 'es' : ''}</span>
          </td>
          <td>
            <div class="small fw-semibold"><i class="bi ${method === 'Courier' ? 'bi-box-seam' : 'bi-truck'} text-primary me-1"></i>${method}</div>
            <div class="extra-small text-muted">${d.companyName || 'Not Assigned'}</div>
          </td>
          <td>${statusBadge}</td>
          <td class="text-end pe-3">
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-outline-primary action-update-dispatch" data-id="${order.id}" title="Update Dispatch Details">
                <i class="bi bi-pencil me-1"></i> Dispatch Form
              </button>
              <button type="button" class="btn btn-outline-success action-print-courier-receipt" data-id="${order.id}" title="Print Courier Receipt">
                <i class="bi bi-receipt me-1"></i> Receipt
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    attachDispatchActionListeners();
  };

  // Production Kanban Render
  const renderProductionView = () => {
    const procEl = document.getElementById('prodListProcessing');
    const printEl = document.getElementById('prodListPrinting');
    const finishEl = document.getElementById('prodListFinishing');

    if (!procEl || !printEl || !finishEl) return;

    const getColHtml = (statusName) => {
      const list = state.orders.filter(o => o.status === statusName);
      if (list.length === 0) {
        return `<div class="text-center text-muted small py-4 bg-light rounded-3">No active jobs in ${statusName}</div>`;
      }
      return list.map(o => `
        <div class="card mb-3 shadow-sm border border-slate-200 rounded-3 p-3">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="font-monospace fw-bold small text-primary">${o.id}</span>
            ${getPriorityBadge(o.priority)}
          </div>
          <h6 class="fw-bold text-dark mb-1">${o.customer}</h6>
          <p class="small text-muted mb-2 text-truncate-2">${o.jobDescription}</p>
          <div class="d-flex justify-content-between align-items-center extra-small text-secondary pt-2 border-top">
            <span><i class="bi bi-person me-1"></i>${o.assignedStaff || 'Unassigned'}</span>
            <button type="button" class="btn btn-sm btn-link p-0 action-update-status text-decoration-none" data-id="${o.id}">Move Status &rarr;</button>
          </div>
        </div>
      `).join('');
    };

    procEl.innerHTML = getColHtml('Processing');
    printEl.innerHTML = getColHtml('Printing');
    finishEl.innerHTML = getColHtml('Finishing');

    document.querySelectorAll('.action-update-status').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openUpdateStatusModal(btn.dataset.id);
      });
    });
  };

  // Action Handlers
  const attachRowActionListeners = () => {
    document.querySelectorAll('.action-view-order').forEach(btn => {
      btn.addEventListener('click', () => openViewOrderPanel(btn.dataset.id));
    });

    document.querySelectorAll('.action-print-order').forEach(btn => {
      btn.addEventListener('click', () => printOrderWorksheet(btn.dataset.id));
    });

    document.querySelectorAll('.action-edit-order').forEach(btn => {
      btn.addEventListener('click', () => openEditOrderModal(btn.dataset.id));
    });

    document.querySelectorAll('.action-assign-delivery').forEach(btn => {
      btn.addEventListener('click', () => openAssignDeliveryModal(btn.dataset.id));
    });

    document.querySelectorAll('.action-update-status').forEach(btn => {
      btn.addEventListener('click', () => openUpdateStatusModal(btn.dataset.id));
    });

    document.querySelectorAll('.action-delete-order').forEach(btn => {
      btn.addEventListener('click', () => confirmDeleteOrder(btn.dataset.id));
    });
  };

  const attachDispatchActionListeners = () => {
    document.querySelectorAll('.action-update-dispatch').forEach(btn => {
      btn.addEventListener('click', () => openDispatchModal(btn.dataset.id));
    });

    document.querySelectorAll('.action-print-courier-receipt').forEach(btn => {
      btn.addEventListener('click', () => openCourierReceiptModal(btn.dataset.id));
    });
  };

  // VIEW ORDER PANEL
  const openViewOrderPanel = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.selectedOrderId = orderId;
    const offcanvasEl = document.getElementById('viewOrderOffcanvas');
    if (!offcanvasEl) return;

    const remaining = calculateRemaining(order.expectedDeliveryDate, order.status);
    const isBillAvailable = Boolean(order.bill_drive_link && order.bill_drive_link.trim());

    // Update panel header
    document.getElementById('viewOrderPanelId').textContent = order.id;
    document.getElementById('viewOrderPanelStatusBadge').innerHTML = getStatusBadge(order.status);

    // Render Body Details
    const bodyEl = document.getElementById('viewOrderPanelBody');
    bodyEl.innerHTML = `
      <!-- Stepper Progress Indicator -->
      <div class="mb-4">
        <label class="form-label text-muted extra-small text-uppercase fw-bold mb-2">Production Workflow</label>
        ${renderProductionStepper(order.status)}
      </div>

      <!-- Customer & Job Details Card -->
      <div class="card p-3 mb-3 border bg-light-subtle rounded-3">
        <div class="d-flex justify-content-between align-items-start mb-2">
          <div>
            <span class="extra-small text-muted text-uppercase fw-bold">Customer Info</span>
            <h5 class="fw-bold text-dark mb-0">${order.customer}</h5>
          </div>
          ${getPriorityBadge(order.priority)}
        </div>
        <div class="small text-secondary mb-2">
          <div><i class="bi bi-telephone-fill text-primary me-1"></i> ${order.phone}</div>
          <div><i class="bi bi-envelope-fill text-primary me-1"></i> ${order.email || 'None provided'}</div>
          <div><i class="bi bi-geo-alt-fill text-danger me-1"></i> ${order.address}</div>
        </div>
      </div>

      <!-- Job & Production Info -->
      <div class="card p-3 mb-3 border rounded-3">
        <span class="extra-small text-muted text-uppercase fw-bold mb-2">Job Specifications</span>
        <div class="fw-bold text-dark mb-2">${order.jobDescription}</div>
        <div class="row g-2 small">
          <div class="col-6">
            <span class="text-muted">Category:</span> <strong class="text-dark">${order.category || 'General Print'}</strong>
          </div>
          <div class="col-6">
            <span class="text-muted">Quantity:</span> <strong class="text-primary">${Number(order.quantity || 0).toLocaleString()} pcs</strong>
          </div>
          <div class="col-6">
            <span class="text-muted">Order Date:</span> <strong class="text-dark">${formatDisplayDate(order.orderDate)}</strong>
          </div>
          <div class="col-6">
            <span class="text-muted">Assigned Staff:</span> <strong class="text-dark">${order.assignedStaff || 'Unassigned'}</strong>
          </div>
          <div class="col-6">
            <span class="text-muted">Delivery Date:</span> <strong class="text-dark">${formatDisplayDate(order.expectedDeliveryDate)}</strong>
          </div>
          <div class="col-6">
            <span class="text-muted">Timeline:</span> ${getRemainingBadge(remaining)}
          </div>
        </div>
      </div>

      <!-- Reference Images -->
      <div class="card p-3 mb-3 border rounded-3">
        <span class="extra-small text-muted text-uppercase fw-bold mb-2">Uploaded Reference Files &amp; Proofs</span>
        ${order.referenceImages && order.referenceImages.length > 0 ? `
          <div class="d-flex gap-2 flex-wrap">
            ${order.referenceImages.map((img, i) => `
              <a href="${img}" target="_blank" rel="noopener noreferrer">
                <img src="${img}" alt="Proof ${i + 1}" class="rounded-2 border" style="width: 80px; height: 80px; object-fit: cover;">
              </a>
            `).join('')}
          </div>
        ` : `
          <div class="text-muted small italic">No reference artwork attached.</div>
        `}
      </div>

      <!-- Bill Link Card -->
      <div class="card p-3 mb-3 border rounded-3 bg-white">
        <div class="d-flex justify-content-between align-items-center">
          <div>
            <span class="extra-small text-muted text-uppercase fw-bold">Tax Invoice / Bill</span>
            <div class="fw-semibold text-dark">Data field: <code>bill_drive_link</code></div>
          </div>
          ${isBillAvailable ? `
            <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-danger">
              <i class="bi bi-box-arrow-up-right me-1"></i> View Bill
            </a>
          ` : `
            <span class="badge bg-secondary-subtle text-secondary py-2 px-3">
              <i class="bi bi-info-circle me-1"></i> Bill not available
            </span>
          `}
        </div>
      </div>

      <!-- Dispatch Information Card -->
      <div class="card p-3 mb-3 border rounded-3">
        <span class="extra-small text-muted text-uppercase fw-bold mb-2">Dispatch Information</span>
        ${order.dispatch ? `
          <div class="small">
            <div class="d-flex justify-content-between mb-1">
              <span class="text-muted">Status:</span>
              <strong>${order.dispatch.status}</strong>
            </div>
            <div class="d-flex justify-content-between mb-1">
              <span class="text-muted">Method:</span>
              <strong>${order.dispatch.method} (${order.dispatch.companyName})</strong>
            </div>
            <div class="d-flex justify-content-between mb-1">
              <span class="text-muted">Tracking / LR:</span>
              <strong class="font-monospace text-primary">${order.dispatch.trackingNumber}</strong>
            </div>
            <div class="d-flex justify-content-between mb-1">
              <span class="text-muted">Parcel Count:</span>
              <strong>${order.dispatch.parcelQuantity} Packages</strong>
            </div>
            <div class="d-flex justify-content-between mb-2">
              <span class="text-muted">Dispatch Date:</span>
              <strong>${formatDisplayDate(order.dispatch.dispatchDate)}</strong>
            </div>
            ${order.dispatch.parcelPhotoUrl ? `
              <div class="mt-2">
                <span class="extra-small text-muted d-block mb-1">Parcel Photo:</span>
                <img src="${order.dispatch.parcelPhotoUrl}" class="rounded border" style="width: 70px; height: 70px; object-fit: cover;">
              </div>
            ` : ''}
          </div>
        ` : `
          <div class="text-muted small">No dispatch details logged yet. Completed orders can be dispatched via the Dispatch tab.</div>
        `}
      </div>
    `;

    if (window.bootstrap && window.bootstrap.Offcanvas) {
      const bsOffcanvas = window.bootstrap.Offcanvas.getInstance(offcanvasEl) || new window.bootstrap.Offcanvas(offcanvasEl);
      bsOffcanvas.show();
    }
  };

  // ASSIGN DELIVERY DATE MODAL
  const openAssignDeliveryModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.assigningDeliveryOrderId = orderId;
    document.getElementById('assignDeliveryOrderId').textContent = order.id;
    document.getElementById('assignDeliveryCustomer').textContent = order.customer;
    document.getElementById('assignDeliveryCurrentDate').textContent = formatDisplayDate(order.expectedDeliveryDate);

    const calcEl = document.getElementById('assignDeliveryCalculatedDate');
    const customInput = document.getElementById('customDeliveryDateInput');
    const select = document.getElementById('assignDeliveryPresetSelect');

    select.value = '3';
    customInput.classList.add('d-none');

    const updateCalc = () => {
      const val = select.value;
      if (val === 'custom') {
        customInput.classList.remove('d-none');
        if (customInput.value) {
          calcEl.textContent = formatDisplayDate(customInput.value);
        } else {
          calcEl.textContent = 'Please choose custom date';
        }
      } else {
        customInput.classList.add('d-none');
        const days = parseInt(val, 10);
        const target = addDays(new Date(), days);
        calcEl.textContent = `${formatDisplayDate(formatDate(target))} (${days} days from today)`;
      }
    };

    select.onchange = updateCalc;
    customInput.onchange = updateCalc;
    updateCalc();

    const modalEl = document.getElementById('modalAssignDeliveryDate');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveAssignedDeliveryDate = () => {
    const order = state.orders.find(o => o.id === state.assigningDeliveryOrderId);
    if (!order) return;

    const select = document.getElementById('assignDeliveryPresetSelect');
    const customInput = document.getElementById('customDeliveryDateInput');

    let newDateStr = '';
    if (select.value === 'custom') {
      if (!customInput.value) {
        alert('Please pick a custom delivery date.');
        return;
      }
      newDateStr = customInput.value;
    } else {
      const days = parseInt(select.value, 10);
      newDateStr = formatDate(addDays(new Date(), days));
    }

    order.expectedDeliveryDate = newDateStr;
    saveState();

    const modalEl = document.getElementById('modalAssignDeliveryDate');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    renderAllViews();
    showToast('Delivery date assigned');
  };

  // UPDATE STATUS MODAL
  const openUpdateStatusModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.updatingStatusOrderId = orderId;
    document.getElementById('updateStatusOrderId').textContent = order.id;
    document.getElementById('updateStatusCustomer').textContent = order.customer;
    document.getElementById('updateStatusSelect').value = order.status;

    // Visual Stepper preview
    const previewContainer = document.getElementById('updateStatusStepperContainer');
    if (previewContainer) {
      previewContainer.innerHTML = renderProductionStepper(order.status);
    }

    const select = document.getElementById('updateStatusSelect');
    select.onchange = () => {
      if (previewContainer) {
        previewContainer.innerHTML = renderProductionStepper(select.value);
      }
    };

    const modalEl = document.getElementById('modalUpdateStatus');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveUpdatedStatus = () => {
    const order = state.orders.find(o => o.id === state.updatingStatusOrderId);
    if (!order) return;

    const newStatus = document.getElementById('updateStatusSelect').value;
    order.status = newStatus;

    // If marked Completed, make sure dispatch structure is initialized
    if (newStatus === 'Completed' && !order.dispatch) {
      order.dispatch = {
        method: 'Courier',
        companyName: '',
        trackingNumber: '',
        dispatchDate: formatDate(new Date()),
        parcelQuantity: 1,
        parcelPhotoUrl: '',
        receiptNumber: '',
        receiptImageUrl: '',
        details: '',
        remarks: '',
        status: 'Ready for Dispatch'
      };
    }

    saveState();

    const modalEl = document.getElementById('modalUpdateStatus');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    renderAllViews();
    showToast('Order status updated successfully');
  };

  // DELETE ORDER CONFIRMATION
  const confirmDeleteOrder = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    document.getElementById('deleteConfirmOrderId').textContent = order.id;
    document.getElementById('deleteConfirmCustomer').textContent = order.customer;

    const btn = document.getElementById('btnConfirmDeleteOrder');
    btn.onclick = () => {
      state.orders = state.orders.filter(o => o.id !== orderId);
      saveState();

      const modalEl = document.getElementById('modalDeleteConfirm');
      if (modalEl && window.bootstrap) {
        const bsModal = window.bootstrap.Modal.getInstance(modalEl);
        if (bsModal) bsModal.hide();
      }

      renderAllViews();
      showToast('Order deleted successfully');
    };

    const modalEl = document.getElementById('modalDeleteConfirm');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  // EDIT ORDER MODAL
  const openEditOrderModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.editingOrderId = orderId;
    document.getElementById('editOrderIdInput').value = order.id;
    document.getElementById('editCustomerInput').value = order.customer;
    document.getElementById('editPhoneInput').value = order.phone;
    document.getElementById('editEmailInput').value = order.email || '';
    document.getElementById('editAddressInput').value = order.address || '';
    document.getElementById('editJobDescInput').value = order.jobDescription;
    document.getElementById('editQuantityInput').value = order.quantity || 1000;
    document.getElementById('editPrioritySelect').value = order.priority;
    document.getElementById('editStaffSelect').value = order.assignedStaff || 'Karthik Raja';
    document.getElementById('editBillLinkInput').value = order.bill_drive_link || '';

    const modalEl = document.getElementById('modalEditOrder');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveEditedOrder = () => {
    const order = state.orders.find(o => o.id === state.editingOrderId);
    if (!order) return;

    order.customer = document.getElementById('editCustomerInput').value.trim();
    order.phone = document.getElementById('editPhoneInput').value.trim();
    order.email = document.getElementById('editEmailInput').value.trim();
    order.address = document.getElementById('editAddressInput').value.trim();
    order.jobDescription = document.getElementById('editJobDescInput').value.trim();
    order.quantity = parseInt(document.getElementById('editQuantityInput').value, 10) || 1000;
    order.priority = document.getElementById('editPrioritySelect').value;
    order.assignedStaff = document.getElementById('editStaffSelect').value;
    order.bill_drive_link = document.getElementById('editBillLinkInput').value.trim();

    saveState();

    const modalEl = document.getElementById('modalEditOrder');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    renderAllViews();
    showToast('Order details updated successfully');
  };

  // DISPATCH DETAILS MODAL
  const openDispatchModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.dispatchingOrderId = orderId;
    document.getElementById('dispatchModalOrderId').textContent = order.id;
    document.getElementById('dispatchModalCustomer').textContent = order.customer;
    document.getElementById('dispatchModalAddress').textContent = order.address;

    const d = order.dispatch || {};
    document.getElementById('dispatchMethodSelect').value = d.method || 'Courier';
    document.getElementById('dispatchCompanyInput').value = d.companyName || '';
    document.getElementById('dispatchTrackingInput').value = d.trackingNumber || '';
    document.getElementById('dispatchDateInput').value = d.dispatchDate || formatDate(new Date());
    document.getElementById('dispatchParcelQtyInput').value = d.parcelQuantity || 1;
    document.getElementById('dispatchReceiptNumInput').value = d.receiptNumber || '';
    document.getElementById('dispatchDetailsInput').value = d.details || '';
    document.getElementById('dispatchRemarksInput').value = d.remarks || '';
    document.getElementById('dispatchStatusSelect').value = d.status || 'Ready for Dispatch';

    // Image previews
    const parcelImgPrev = document.getElementById('dispatchParcelPhotoPreview');
    const receiptImgPrev = document.getElementById('dispatchReceiptPhotoPreview');

    if (parcelImgPrev) {
      parcelImgPrev.src = d.parcelPhotoUrl || '';
      parcelImgPrev.classList.toggle('d-none', !d.parcelPhotoUrl);
    }
    if (receiptImgPrev) {
      receiptImgPrev.src = d.receiptImageUrl || '';
      receiptImgPrev.classList.toggle('d-none', !d.receiptImageUrl);
    }

    const modalEl = document.getElementById('modalDispatchDetails');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const saveDispatchDetails = () => {
    const order = state.orders.find(o => o.id === state.dispatchingOrderId);
    if (!order) return;

    if (!order.dispatch) order.dispatch = {};

    order.dispatch.method = document.getElementById('dispatchMethodSelect').value;
    order.dispatch.companyName = document.getElementById('dispatchCompanyInput').value.trim();
    order.dispatch.trackingNumber = document.getElementById('dispatchTrackingInput').value.trim();
    order.dispatch.dispatchDate = document.getElementById('dispatchDateInput').value;
    order.dispatch.parcelQuantity = parseInt(document.getElementById('dispatchParcelQtyInput').value, 10) || 1;
    order.dispatch.receiptNumber = document.getElementById('dispatchReceiptNumInput').value.trim();
    order.dispatch.details = document.getElementById('dispatchDetailsInput').value.trim();
    order.dispatch.remarks = document.getElementById('dispatchRemarksInput').value.trim();
    order.dispatch.status = document.getElementById('dispatchStatusSelect').value;

    // Automatically transition order status if dispatched / delivered
    if (order.dispatch.status === 'Dispatched' || order.dispatch.status === 'In Transit') {
      order.status = 'Dispatch';
    } else if (order.dispatch.status === 'Delivered') {
      order.status = 'Delivered';
    }

    saveState();

    const modalEl = document.getElementById('modalDispatchDetails');
    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl);
      if (bsModal) bsModal.hide();
    }

    renderAllViews();
    showToast('Dispatch details saved');
  };

  // File Upload Preview Listeners
  const setupImageUploads = () => {
    const parcelFileInput = document.getElementById('dispatchParcelPhotoInput');
    const parcelPreview = document.getElementById('dispatchParcelPhotoPreview');
    if (parcelFileInput && parcelPreview) {
      parcelFileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (re) => {
            parcelPreview.src = re.target.result;
            parcelPreview.classList.remove('d-none');
            const order = state.orders.find(o => o.id === state.dispatchingOrderId);
            if (order) {
              if (!order.dispatch) order.dispatch = {};
              order.dispatch.parcelPhotoUrl = re.target.result;
            }
          };
          reader.readAsDataURL(file);
        }
      };
    }

    const receiptFileInput = document.getElementById('dispatchReceiptPhotoInput');
    const receiptPreview = document.getElementById('dispatchReceiptPhotoPreview');
    if (receiptFileInput && receiptPreview) {
      receiptFileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (re) => {
            receiptPreview.src = re.target.result;
            receiptPreview.classList.remove('d-none');
            const order = state.orders.find(o => o.id === state.dispatchingOrderId);
            if (order) {
              if (!order.dispatch) order.dispatch = {};
              order.dispatch.receiptImageUrl = re.target.result;
            }
          };
          reader.readAsDataURL(file);
        }
      };
    }
  };

  // COURIER RECEIPT MODAL
  const openCourierReceiptModal = (orderId) => {
    const order = state.orders.find(o => o.id === orderId);
    if (!order) return;

    state.printingReceiptOrderId = orderId;
    const d = order.dispatch || {};

    const modalEl = document.getElementById('modalCourierReceipt');
    const previewContainer = document.getElementById('courierReceiptPrintContent');

    if (!previewContainer) return;

    previewContainer.innerHTML = `
      <div class="courier-receipt-sheet bg-white p-4 border rounded-3 text-dark font-sans">
        <!-- Header -->
        <div class="d-flex justify-content-between align-items-start border-bottom pb-3 mb-3">
          <div>
            <div class="d-flex align-items-center gap-2 mb-1">
              <span class="badge bg-primary text-white p-2 rounded-2 fs-6"><i class="bi bi-printer-fill"></i></span>
              <h4 class="fw-black mb-0 text-dark" style="letter-spacing: -0.5px;">SRI MAHAVISHNU COLOUR GRAPHICZ</h4>
            </div>
            <p class="small text-muted mb-0">1073/3 P.K.N. Road, near Nandhini Bakery, Sivakasi - 626189</p>
            <p class="small text-muted mb-0">Phone: +91 84382 83441 / +91 94431 22890 | GSTIN: 33AABCS1429Q1ZU</p>
          </div>
          <div class="text-end">
            <span class="badge bg-dark text-white px-3 py-2 fw-bold text-uppercase fs-6">COURIER / DESPATCH RECEIPT</span>
            <div class="mt-2 text-muted small">Date: <strong>${d.dispatchDate || formatDate(new Date())}</strong></div>
          </div>
        </div>

        <!-- Meta Grid -->
        <div class="row g-3 mb-3">
          <div class="col-6">
            <div class="p-3 bg-light rounded-3 border">
              <span class="extra-small text-muted fw-bold text-uppercase d-block mb-1">CONSIGNEE / DELIVER TO:</span>
              <h6 class="fw-bold mb-1 text-dark">${order.customer}</h6>
              <div class="small text-secondary"><i class="bi bi-telephone me-1"></i>${order.phone}</div>
              <div class="small text-secondary mt-1"><i class="bi bi-geo-alt me-1"></i>${order.address}</div>
            </div>
          </div>
          <div class="col-6">
            <div class="p-3 bg-light rounded-3 border">
              <span class="extra-small text-muted fw-bold text-uppercase d-block mb-1">DISPATCH LOGISTICS:</span>
              <div class="small">Method: <strong>${d.method || 'Courier'}</strong></div>
              <div class="small">Carrier: <strong>${d.companyName || 'ST Courier / VRL Transport'}</strong></div>
              <div class="small">Docket / LR No: <strong class="font-monospace text-primary">${d.trackingNumber || 'PENDING-GEN'}</strong></div>
              <div class="small">Parcels: <strong>${d.parcelQuantity || 1} Box(es)</strong></div>
            </div>
          </div>
        </div>

        <!-- Job Item Details -->
        <table class="table table-bordered small mb-3">
          <thead class="table-light">
            <tr>
              <th>Order ID</th>
              <th>Description of Goods &amp; Print Material</th>
              <th>Qty Packed</th>
              <th>Weight / Cartons</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="font-monospace fw-bold">${order.id}</td>
              <td>${order.jobDescription}</td>
              <td class="fw-bold">${Number(order.quantity || 0).toLocaleString()} pcs</td>
              <td>${d.parcelQuantity || 1} Carton(s)</td>
            </tr>
          </tbody>
        </table>

        <!-- QR Code & Signature Section -->
        <div class="row g-3 align-items-end pt-2 border-top">
          <div class="col-4 text-center">
            <div class="qr-placeholder border rounded-3 p-2 bg-light d-inline-block">
              <!-- Inline SVG QR Code Placeholder -->
              <svg width="84" height="84" viewBox="0 0 100 100" fill="none">
                <rect width="100" height="100" fill="white"/>
                <rect x="10" y="10" width="30" height="30" stroke="black" stroke-width="6" fill="none"/>
                <rect x="20" y="20" width="10" height="10" fill="black"/>
                <rect x="60" y="10" width="30" height="30" stroke="black" stroke-width="6" fill="none"/>
                <rect x="70" y="20" width="10" height="10" fill="black"/>
                <rect x="10" y="60" width="30" height="30" stroke="black" stroke-width="6" fill="none"/>
                <rect x="20" y="70" width="10" height="10" fill="black"/>
                <rect x="50" y="50" width="10" height="10" fill="black"/>
                <rect x="65" y="65" width="15" height="15" fill="black"/>
                <rect x="50" y="75" width="8" height="15" fill="black"/>
                <rect x="80" y="50" width="10" height="10" fill="black"/>
              </svg>
            </div>
            <div class="extra-small text-muted mt-1 font-monospace">${order.id}</div>
          </div>
          <div class="col-4 text-center">
            <div class="border-bottom pb-4 mb-1" style="height: 40px;"></div>
            <span class="extra-small text-muted fw-bold text-uppercase">Authorized Despatcher</span>
          </div>
          <div class="col-4 text-center">
            <div class="border-bottom pb-4 mb-1" style="height: 40px;"></div>
            <span class="extra-small text-muted fw-bold text-uppercase">Receiver Signature &amp; Stamp</span>
          </div>
        </div>

        <div class="extra-small text-muted text-center mt-3 pt-2 border-top">
          Printed directly from Sri Mahavishnu Colour Graphicz Order Production System. Sivakasi.
        </div>
      </div>
    `;

    if (modalEl && window.bootstrap) {
      const bsModal = window.bootstrap.Modal.getInstance(modalEl) || new window.bootstrap.Modal(modalEl);
      bsModal.show();
    }
  };

  const printCurrentCourierReceipt = () => {
    const printArea = document.getElementById('courierReceiptPrintContent');
    if (!printArea) return;

    const w = window.open('', '_blank');
    w.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Courier Receipt - ${state.printingReceiptOrderId || 'SMCG'}</title>
          <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
          <style>
            body { background: #fff; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
            @media print {
              body { padding: 0; }
              @page { margin: 1cm; size: A5 landscape; }
            }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          ${printArea.innerHTML}
        </body>
      </html>
    `);
    w.document.close();
  };

  // Job Worksheet Print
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
            @media print {
              @page { margin: 1.5cm; }
            }
          </style>
        </head>
        <body onload="window.print(); window.close();">
          <div class="ticket-header d-flex justify-content-between align-items-center">
            <div>
              <h3 class="fw-bold mb-0">SRI MAHAVISHNU COLOUR GRAPHICZ</h3>
              <p class="small text-muted mb-0">PRODUCTION JOB TICKET &amp; OFFSET ROUTING SHEET</p>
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
                <strong>Assigned Press Staff:</strong> ${order.assignedStaff || 'Unassigned'}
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
              <small class="text-muted">Sign &amp; Plate No</small>
            </div>
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">2. Offset Printing</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Machine Operator</small>
            </div>
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">3. Die-Cut &amp; Finishing</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Finisher Sign</small>
            </div>
            <div class="col-3 text-center border p-2 rounded">
              <span class="small fw-bold">4. Final QC &amp; Pack</span>
              <div style="height: 45px;"></div>
              <small class="text-muted">Quality Inspector</small>
            </div>
          </div>
        </body>
      </html>
    `);
    w.document.close();
  };

  // View Navigation
  const setSection = (sectionName) => {
    state.currentSection = sectionName;

    // Update active state on sidebar
    document.querySelectorAll('.sidebar-nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.section === sectionName);
    });

    // Hide all view panes
    document.querySelectorAll('.dashboard-view-pane').forEach(el => {
      el.classList.add('d-none');
    });

    // Show selected pane
    const targetPane = document.getElementById(`viewPane_${sectionName}`);
    if (targetPane) {
      targetPane.classList.remove('d-none');
    } else {
      // Default to main orders pane for sections like orders, completed, cancelled
      const mainOrdersPane = document.getElementById('viewPane_dashboard');
      if (mainOrdersPane) mainOrdersPane.classList.remove('d-none');
    }

    // Update view header title
    const titleEl = document.getElementById('viewSectionTitle');
    const descEl = document.getElementById('viewSectionSubtitle');

    const titles = {
      dashboard: { title: 'Order Management Dashboard', desc: 'Real-time production pipeline, urgent job alerts, and dispatch control.' },
      orders: { title: 'All Production Orders', desc: 'Complete searchable list of active, pending, and scheduled printing jobs.' },
      production: { title: 'Production Floor Kanban', desc: 'Visual stage tracking for Processing, Printing Press, and Die-Cut Finishing.' },
      completed: { title: 'Completed Production Orders', desc: 'Orders finished and ready for warehouse packout or immediate transport.' },
      dispatch: { title: 'Dispatch & Logistics Control', desc: 'Courier consignments, LR tracking, parcel quantity and receiver verification.' },
      cancelled: { title: 'Cancelled Orders Register', desc: 'Archive of canceled or refunded printing requests.' },
      reports: { title: 'Production Performance & Reports', desc: 'Turnaround speed, on-time delivery rates, and press machine utilization.' },
      settings: { title: 'Dashboard Settings & Staff Roster', desc: 'Staff lead assignments, turnaround SLA defaults, and alert preferences.' }
    };

    if (titles[sectionName]) {
      if (titleEl) titleEl.textContent = titles[sectionName].title;
      if (descEl) descEl.textContent = titles[sectionName].desc;
    }

    renderAllViews();
  };

  // Wire Filter Buttons
  const setupFilterButtons = () => {
    document.querySelectorAll('.header-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.header-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.activeFilter = btn.dataset.filter;
        renderOrderTable();
      });
    });
  };

  // Wire Search
  const setupSearch = () => {
    const searchInput = document.getElementById('headerSearchOrders');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        renderOrderTable();
      });
    }
  };

  // Wire Refresh
  const setupRefresh = () => {
    const refreshBtn = document.getElementById('btnRefreshOrders');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        refreshBtn.classList.add('rotating');
        setTimeout(() => {
          refreshBtn.classList.remove('rotating');
          renderAllViews();
          showToast('Order list refreshed with latest live data');
        }, 500);
      });
    }
  };

  // Wire Save Buttons
  const setupModalActions = () => {
    document.getElementById('btnSaveAssignDelivery')?.addEventListener('click', saveAssignedDeliveryDate);
    document.getElementById('btnSaveUpdateStatus')?.addEventListener('click', saveUpdatedStatus);
    document.getElementById('btnSaveEditOrder')?.addEventListener('click', saveEditedOrder);
    document.getElementById('btnSaveDispatchDetails')?.addEventListener('click', saveDispatchDetails);
    document.getElementById('btnPrintCourierReceiptDirect')?.addEventListener('click', printCurrentCourierReceipt);
  };

  // Master Render
  const renderAllViews = () => {
    renderHeaderBadges();
    renderSummaryCards();
    renderOrderTable();
    renderDispatchTable();
    renderProductionView();
  };

  // Initialization
  document.addEventListener('DOMContentLoaded', () => {
    setupFilterButtons();
    setupSearch();
    setupRefresh();
    setupModalActions();
    setupImageUploads();

    // Wire sidebar navigation
    document.querySelectorAll('.sidebar-nav-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        setSection(item.dataset.section);
      });
    });

    // Summary Card Quick Clicks
    document.querySelectorAll('.summary-card-clickable').forEach(card => {
      card.addEventListener('click', () => {
        const filterTarget = card.dataset.filterTarget;
        const sectionTarget = card.dataset.sectionTarget;
        if (sectionTarget) {
          setSection(sectionTarget);
        } else if (filterTarget) {
          setSection('dashboard');
          const matchingBtn = document.querySelector(`.header-filter-btn[data-filter="${filterTarget}"]`);
          if (matchingBtn) {
            matchingBtn.click();
          }
        }
      });
    });

    // Initial render
    renderAllViews();
  });

  // Global interface for prototype convenience
  window.OrderManagementDashboard = {
    state,
    setSection,
    showToast,
    refresh: renderAllViews
  };

})();
