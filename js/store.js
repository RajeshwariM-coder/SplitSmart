/* ==========================================================================
   SplitSmart State Store & LocalStorage Persistence
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'splitsmart_app_state_v1';

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function createSampleData() {
    const g1 = 'grp_goa_2026';
    const g2 = 'grp_maple_4b';
    const g3 = 'grp_foodies';

    const groups = [
      {
        id: g1,
        name: 'Goa Getaway 2026',
        type: 'Trip',
        description: '4-day beach villa trip, flights, scooty rentals & coastal dinners.',
        currentUserId: 'm_aarav_1',
        createdAt: '2026-10-12T10:00:00Z',
        members: [
          { id: 'm_aarav_1', name: 'Aarav (You)' },
          { id: 'm_priya_1', name: 'Priya Sharma' },
          { id: 'm_rohan_1', name: 'Rohan Mehta' },
          { id: 'm_sneha_1', name: 'Sneha Nair' }
        ]
      },
      {
        id: g2,
        name: 'Maple Residency 4B',
        type: 'Roommates',
        description: 'Monthly apartment rent, utilities, broadband & shared groceries.',
        currentUserId: 'm_aarav_2',
        createdAt: '2026-07-01T09:00:00Z',
        members: [
          { id: 'm_aarav_2', name: 'Aarav (You)' },
          { id: 'm_kabir_2', name: 'Kabir Verma' },
          { id: 'm_meera_2', name: 'Meera Iyer' }
        ]
      },
      {
        id: g3,
        name: 'Weekend Foodies',
        type: 'Friends',
        description: 'Friday dinners, brunch spots, coffee runs & dessert outings.',
        currentUserId: 'm_aarav_3',
        createdAt: '2026-09-05T18:30:00Z',
        members: [
          { id: 'm_aarav_3', name: 'Aarav (You)' },
          { id: 'm_ananya_3', name: 'Ananya Rao' },
          { id: 'm_vikram_3', name: 'Vikram Joshi' },
          { id: 'm_dev_3', name: 'Dev Kapoor' }
        ]
      }
    ];

    const expenses = [
      // Goa Getaway 2026
      {
        id: 'exp_101',
        groupId: g1,
        title: 'Anjuna Beachfront Villa (3 Nights)',
        amount: 18000,
        paidBy: 'm_aarav_1',
        category: 'Rent',
        date: '2026-11-18',
        description: 'Booked 3BHK pool villa near Anjuna beach with breakfast.',
        splitMethod: 'equal',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1', 'm_sneha_1'],
        splitInputs: {},
        shares: { m_aarav_1: 4500, m_priya_1: 4500, m_rohan_1: 4500, m_sneha_1: 4500 },
        createdAt: '2026-11-18T14:20:00Z'
      },
      {
        id: 'exp_102',
        groupId: g1,
        title: 'Flight Tickets (BLR - GOI)',
        amount: 14400,
        paidBy: 'm_priya_1',
        category: 'Travel',
        date: '2026-10-25',
        description: 'Round-trip Indigo tickets for Aarav, Priya & Sneha.',
        splitMethod: 'equal',
        participants: ['m_aarav_1', 'm_priya_1', 'm_sneha_1'],
        splitInputs: {},
        shares: { m_aarav_1: 4800, m_priya_1: 4800, m_sneha_1: 4800 },
        createdAt: '2026-10-25T11:10:00Z'
      },
      {
        id: 'exp_103',
        groupId: g1,
        title: 'Thalassa Sunset Dinner & Drinks',
        amount: 6400,
        paidBy: 'm_rohan_1',
        category: 'Food',
        date: '2026-11-29',
        description: 'Greek dinner platter, mocktails & cocktails (custom share for drinks).',
        splitMethod: 'custom',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1', 'm_sneha_1'],
        splitInputs: { m_aarav_1: 1500, m_priya_1: 1300, m_rohan_1: 2100, m_sneha_1: 1500 },
        shares: { m_aarav_1: 1500, m_priya_1: 1300, m_rohan_1: 2100, m_sneha_1: 1500 },
        createdAt: '2026-11-29T22:15:00Z'
      },
      {
        id: 'exp_104',
        groupId: g1,
        title: 'Scooty Rentals & Fuel (4 Days)',
        amount: 3200,
        paidBy: 'm_aarav_1',
        category: 'Travel',
        date: '2026-12-02',
        description: '3 Activas + petrol refill across North Goa.',
        splitMethod: 'percentage',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1', 'm_sneha_1'],
        splitInputs: { m_aarav_1: 25, m_priya_1: 25, m_rohan_1: 30, m_sneha_1: 20 },
        shares: { m_aarav_1: 800, m_priya_1: 800, m_rohan_1: 960, m_sneha_1: 640 },
        createdAt: '2026-12-02T17:45:00Z'
      },
      {
        id: 'exp_105',
        groupId: g1,
        title: 'Water Sports & Parasailing',
        amount: 4800,
        paidBy: 'm_sneha_1',
        category: 'Other',
        date: '2026-12-05',
        description: 'Baga beach combo package for all 4.',
        splitMethod: 'equal',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1', 'm_sneha_1'],
        splitInputs: {},
        shares: { m_aarav_1: 1200, m_priya_1: 1200, m_rohan_1: 1200, m_sneha_1: 1200 },
        createdAt: '2026-12-05T16:10:00Z'
      },
      {
        id: 'exp_106',
        groupId: g1,
        title: 'Souvenirs & Beach Essentials',
        amount: 2150,
        paidBy: 'm_priya_1',
        category: 'Shopping',
        date: '2026-12-07',
        description: 'Sunscreen, hats, and snacks for return journey.',
        splitMethod: 'equal',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1', 'm_sneha_1'],
        splitInputs: {},
        shares: { m_aarav_1: 537.5, m_priya_1: 537.5, m_rohan_1: 537.5, m_sneha_1: 537.5 },
        createdAt: '2026-12-07T19:00:00Z'
      },
      {
        id: 'exp_107',
        groupId: g1,
        title: 'Airport Cab & Toll Charges',
        amount: 1650,
        paidBy: 'm_aarav_1',
        category: 'Travel',
        date: '2026-09-19',
        description: 'Advance cab booking deposit.',
        splitMethod: 'equal',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1'],
        splitInputs: {},
        shares: { m_aarav_1: 550, m_priya_1: 550, m_rohan_1: 550 },
        createdAt: '2026-09-19T09:15:00Z'
      },
      {
        id: 'exp_108',
        groupId: g1,
        title: 'Travel Insurance & Gear',
        amount: 1800,
        paidBy: 'm_rohan_1',
        category: 'Shopping',
        date: '2026-08-14',
        description: 'Waterproof phone pouches and dry bags.',
        splitMethod: 'equal',
        participants: ['m_aarav_1', 'm_priya_1', 'm_rohan_1', 'm_sneha_1'],
        splitInputs: {},
        shares: { m_aarav_1: 450, m_priya_1: 450, m_rohan_1: 450, m_sneha_1: 450 },
        createdAt: '2026-08-14T14:00:00Z'
      },

      // Maple Residency 4B (Roommates)
      {
        id: 'exp_201',
        groupId: g2,
        title: 'December Apartment Rent',
        amount: 36000,
        paidBy: 'm_aarav_2',
        category: 'Rent',
        date: '2026-12-01',
        description: 'Master bedroom 40%, other two bedrooms 30% each.',
        splitMethod: 'percentage',
        participants: ['m_aarav_2', 'm_kabir_2', 'm_meera_2'],
        splitInputs: { m_aarav_2: 40, m_kabir_2: 30, m_meera_2: 30 },
        shares: { m_aarav_2: 14400, m_kabir_2: 10800, m_meera_2: 10800 },
        createdAt: '2026-12-01T10:05:00Z'
      },
      {
        id: 'exp_202',
        groupId: g2,
        title: 'BESCOM Electricity & Fiber WiFi',
        amount: 3450,
        paidBy: 'm_kabir_2',
        category: 'Utilities',
        date: '2026-12-04',
        description: 'ACT Fibernet 300Mbps + monthly power bill.',
        splitMethod: 'equal',
        participants: ['m_aarav_2', 'm_kabir_2', 'm_meera_2'],
        splitInputs: {},
        shares: { m_aarav_2: 1150, m_kabir_2: 1150, m_meera_2: 1150 },
        createdAt: '2026-12-04T12:30:00Z'
      },
      {
        id: 'exp_203',
        groupId: g2,
        title: 'BigBasket Weekly Groceries',
        amount: 2880,
        paidBy: 'm_meera_2',
        category: 'Food',
        date: '2026-11-22',
        description: 'Fruits, coffee, oat milk, veggies & pantry staples.',
        splitMethod: 'equal',
        participants: ['m_aarav_2', 'm_kabir_2', 'm_meera_2'],
        splitInputs: {},
        shares: { m_aarav_2: 960, m_kabir_2: 960, m_meera_2: 960 },
        createdAt: '2026-11-22T19:40:00Z'
      },
      {
        id: 'exp_204',
        groupId: g2,
        title: 'November Apartment Rent',
        amount: 36000,
        paidBy: 'm_aarav_2',
        category: 'Rent',
        date: '2026-11-01',
        description: 'Monthly rent transfer to landlord.',
        splitMethod: 'percentage',
        participants: ['m_aarav_2', 'm_kabir_2', 'm_meera_2'],
        splitInputs: { m_aarav_2: 40, m_kabir_2: 30, m_meera_2: 30 },
        shares: { m_aarav_2: 14400, m_kabir_2: 10800, m_meera_2: 10800 },
        createdAt: '2026-11-01T09:00:00Z'
      },
      {
        id: 'exp_205',
        groupId: g2,
        title: 'Water Purifier Filter Service',
        amount: 1800,
        paidBy: 'm_kabir_2',
        category: 'Utilities',
        date: '2026-10-15',
        description: 'Annual Kent RO membrane replacement.',
        splitMethod: 'equal',
        participants: ['m_aarav_2', 'm_kabir_2', 'm_meera_2'],
        splitInputs: {},
        shares: { m_aarav_2: 600, m_kabir_2: 600, m_meera_2: 600 },
        createdAt: '2026-10-15T15:20:00Z'
      },

      // Weekend Foodies
      {
        id: 'exp_301',
        groupId: g3,
        title: 'Third Wave Coffee & Croissants',
        amount: 1480,
        paidBy: 'm_aarav_3',
        category: 'Food',
        date: '2026-12-06',
        description: 'Sunday morning coffee catch-up.',
        splitMethod: 'equal',
        participants: ['m_aarav_3', 'm_ananya_3', 'm_vikram_3', 'm_dev_3'],
        splitInputs: {},
        shares: { m_aarav_3: 370, m_ananya_3: 370, m_vikram_3: 370, m_dev_3: 370 },
        createdAt: '2026-12-06T11:20:00Z'
      },
      {
        id: 'exp_302',
        groupId: g3,
        title: 'Burma Burma Team Dinner',
        amount: 4600,
        paidBy: 'm_ananya_3',
        category: 'Food',
        date: '2026-11-28',
        description: 'Khao Suey, lotus stem crisps & bubble tea.',
        splitMethod: 'custom',
        participants: ['m_aarav_3', 'm_ananya_3', 'm_vikram_3', 'm_dev_3'],
        splitInputs: { m_aarav_3: 1150, m_ananya_3: 1050, m_vikram_3: 1300, m_dev_3: 1100 },
        shares: { m_aarav_3: 1150, m_ananya_3: 1050, m_vikram_3: 1300, m_dev_3: 1100 },
        createdAt: '2026-11-28T21:40:00Z'
      }
    ];

    const settlements = [
      {
        id: 'stl_101',
        groupId: g1,
        fromId: 'm_sneha_1',
        toId: 'm_aarav_1',
        amount: 2000,
        date: '2026-12-08',
        note: 'UPI partial settlement',
        createdAt: '2026-12-08T18:00:00Z'
      },
      {
        id: 'stl_201',
        groupId: g2,
        fromId: 'm_kabir_2',
        toId: 'm_aarav_2',
        amount: 10800,
        date: '2026-11-03',
        note: 'November rent share via GPay',
        createdAt: '2026-11-03T10:30:00Z'
      }
    ];

    const activities = [
      {
        id: 'act_1',
        groupId: g1,
        text: 'Sneha Nair paid ₹2,000.00 to Aarav (You) as a settlement.',
        timestamp: '2026-12-08T18:00:00Z'
      },
      {
        id: 'act_2',
        groupId: g1,
        text: 'Priya Sharma added "Souvenirs & Beach Essentials" (₹2,150.00).',
        timestamp: '2026-12-07T19:00:00Z'
      },
      {
        id: 'act_3',
        groupId: g3,
        text: 'Aarav (You) added "Third Wave Coffee & Croissants" (₹1,480.00).',
        timestamp: '2026-12-06T11:20:00Z'
      },
      {
        id: 'act_4',
        groupId: g1,
        text: 'Sneha Nair added "Water Sports & Parasailing" (₹4,800.00).',
        timestamp: '2026-12-05T16:10:00Z'
      },
      {
        id: 'act_5',
        groupId: g2,
        text: 'Kabir Verma added "BESCOM Electricity & Fiber WiFi" (₹3,450.00).',
        timestamp: '2026-12-04T12:30:00Z'
      }
    ];

    return {
      activeGroupId: g1,
      settings: {
        userName: 'Aarav',
        currencySymbol: '₹',
        showDecimals: true
      },
      groups: groups,
      expenses: expenses,
      settlements: settlements,
      activities: activities
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const sample = createSampleData();
        saveState(sample);
        return sample;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.groups)) {
        const sample = createSampleData();
        saveState(sample);
        return sample;
      }
      return parsed;
    } catch (err) {
      console.warn('Failed to parse localStorage state, falling back to sample data:', err);
      return createSampleData();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save to localStorage:', err);
    }
  }

  let state = loadState();

  function getState() {
    return state;
  }

  function getActiveGroup() {
    if (!state.groups.length) return null;
    const found = state.groups.find(function (g) { return g.id === state.activeGroupId; });
    if (found) return found;
    state.activeGroupId = state.groups[0].id;
    saveState(state);
    return state.groups[0];
  }

  function setActiveGroup(groupId) {
    if (state.groups.some(function (g) { return g.id === groupId; })) {
      state.activeGroupId = groupId;
      saveState(state);
    }
  }

  function getGroupExpenses(groupId) {
    return state.expenses
      .filter(function (e) { return e.groupId === groupId; })
      .sort(function (a, b) {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }

  function getGroupSettlements(groupId) {
    return state.settlements
      .filter(function (s) { return s.groupId === groupId; })
      .sort(function (a, b) {
        return (b.createdAt || b.date || '').localeCompare(a.createdAt || a.date || '');
      });
  }

  function logActivity(groupId, text) {
    state.activities.unshift({
      id: uid('act'),
      groupId: groupId,
      text: text,
      timestamp: new Date().toISOString()
    });
    if (state.activities.length > 50) {
      state.activities = state.activities.slice(0, 50);
    }
  }

  function createGroup(payload) {
    const members = payload.members.map(function (name, idx) {
      return {
        id: uid('m'),
        name: name.trim()
      };
    });
    const currentUserIdx = Math.min(Math.max(0, payload.currentUserIndex || 0), members.length - 1);
    const group = {
      id: uid('grp'),
      name: payload.name.trim(),
      type: payload.type || 'Friends',
      description: (payload.description || '').trim(),
      currentUserId: members[currentUserIdx] ? members[currentUserIdx].id : '',
      createdAt: new Date().toISOString(),
      members: members
    };
    state.groups.unshift(group);
    state.activeGroupId = group.id;
    logActivity(group.id, 'Created new group "' + group.name + '" with ' + members.length + ' members.');
    saveState(state);
    return group;
  }

  function updateGroup(groupId, updates) {
    const group = state.groups.find(function (g) { return g.id === groupId; });
    if (!group) return null;
    if (typeof updates.name === 'string') group.name = updates.name.trim();
    if (typeof updates.type === 'string') group.type = updates.type;
    if (typeof updates.description === 'string') group.description = updates.description.trim();
    if (typeof updates.currentUserId === 'string') group.currentUserId = updates.currentUserId;
    logActivity(group.id, 'Updated group details for "' + group.name + '".');
    saveState(state);
    return group;
  }

  function deleteGroup(groupId) {
    const idx = state.groups.findIndex(function (g) { return g.id === groupId; });
    if (idx === -1) return false;
    const removed = state.groups[idx];
    state.groups.splice(idx, 1);
    state.expenses = state.expenses.filter(function (e) { return e.groupId !== groupId; });
    state.settlements = state.settlements.filter(function (s) { return s.groupId !== groupId; });
    state.activities = state.activities.filter(function (a) { return a.groupId !== groupId; });
    if (state.activeGroupId === groupId) {
      state.activeGroupId = state.groups[0] ? state.groups[0].id : null;
    }
    saveState(state);
    return removed;
  }

  function addMember(groupId, name) {
    const group = state.groups.find(function (g) { return g.id === groupId; });
    if (!group) return null;
    const member = { id: uid('m'), name: name.trim() };
    group.members.push(member);
    if (!group.currentUserId) group.currentUserId = member.id;
    logActivity(groupId, 'Added ' + member.name + ' to "' + group.name + '".');
    saveState(state);
    return member;
  }

  function renameMember(groupId, memberId, newName) {
    const group = state.groups.find(function (g) { return g.id === groupId; });
    if (!group) return false;
    const member = group.members.find(function (m) { return m.id === memberId; });
    if (!member) return false;
    const oldName = member.name;
    member.name = newName.trim();
    logActivity(groupId, 'Renamed member "' + oldName + '" to "' + member.name + '".');
    saveState(state);
    return true;
  }

  function canRemoveMember(groupId, memberId) {
    const group = state.groups.find(function (g) { return g.id === groupId; });
    if (!group) return { ok: false, reason: 'Group not found.' };
    if (group.members.length <= 2) {
      return { ok: false, reason: 'A group must have at least 2 members to split expenses.' };
    }
    const referencedInExp = state.expenses.some(function (e) {
      return e.groupId === groupId && (e.paidBy === memberId || (e.shares && e.shares[memberId] > 0));
    });
    const referencedInStl = state.settlements.some(function (s) {
      return s.groupId === groupId && (s.fromId === memberId || s.toId === memberId);
    });
    if (referencedInExp || referencedInStl) {
      return {
        ok: false,
        reason: 'This member is part of existing expenses or settlements. Delete or edit those transactions first.'
      };
    }
    return { ok: true, reason: '' };
  }

  function removeMember(groupId, memberId) {
    const check = canRemoveMember(groupId, memberId);
    if (!check.ok) return check;
    const group = state.groups.find(function (g) { return g.id === groupId; });
    const member = group.members.find(function (m) { return m.id === memberId; });
    group.members = group.members.filter(function (m) { return m.id !== memberId; });
    if (group.currentUserId === memberId && group.members[0]) {
      group.currentUserId = group.members[0].id;
    }
    logActivity(groupId, 'Removed ' + (member ? member.name : 'member') + ' from "' + group.name + '".');
    saveState(state);
    return { ok: true, reason: '' };
  }

  function addExpense(payload) {
    const expense = {
      id: uid('exp'),
      groupId: payload.groupId,
      title: payload.title.trim(),
      amount: Number(payload.amount),
      paidBy: payload.paidBy,
      category: payload.category,
      date: payload.date,
      description: (payload.description || '').trim(),
      splitMethod: payload.splitMethod,
      participants: payload.participants.slice(),
      splitInputs: Object.assign({}, payload.splitInputs || {}),
      shares: Object.assign({}, payload.shares),
      createdAt: new Date().toISOString()
    };
    state.expenses.unshift(expense);
    const group = state.groups.find(function (g) { return g.id === expense.groupId; });
    const payer = group && group.members.find(function (m) { return m.id === expense.paidBy; });
    logActivity(
      expense.groupId,
      (payer ? payer.name : 'Someone') + ' added "' + expense.title + '" (' +
      global.SplitSmart.Calc.formatINR(expense.amount, state.settings.currencySymbol) + ').'
    );
    saveState(state);
    return expense;
  }

  function updateExpense(expenseId, payload) {
    const idx = state.expenses.findIndex(function (e) { return e.id === expenseId; });
    if (idx === -1) return null;
    const existing = state.expenses[idx];
    const updated = Object.assign({}, existing, {
      groupId: payload.groupId,
      title: payload.title.trim(),
      amount: Number(payload.amount),
      paidBy: payload.paidBy,
      category: payload.category,
      date: payload.date,
      description: (payload.description || '').trim(),
      splitMethod: payload.splitMethod,
      participants: payload.participants.slice(),
      splitInputs: Object.assign({}, payload.splitInputs || {}),
      shares: Object.assign({}, payload.shares)
    });
    state.expenses[idx] = updated;
    logActivity(updated.groupId, 'Updated expense "' + updated.title + '" (' +
      global.SplitSmart.Calc.formatINR(updated.amount, state.settings.currencySymbol) + ').');
    saveState(state);
    return updated;
  }

  function deleteExpense(expenseId) {
    const idx = state.expenses.findIndex(function (e) { return e.id === expenseId; });
    if (idx === -1) return null;
    const removed = state.expenses[idx];
    state.expenses.splice(idx, 1);
    logActivity(removed.groupId, 'Deleted expense "' + removed.title + '".');
    saveState(state);
    return removed;
  }

  function addSettlement(payload) {
    const stl = {
      id: uid('stl'),
      groupId: payload.groupId,
      fromId: payload.fromId,
      toId: payload.toId,
      amount: Number(payload.amount),
      date: payload.date || new Date().toISOString().slice(0, 10),
      note: (payload.note || 'Marked as settled').trim(),
      createdAt: new Date().toISOString()
    };
    state.settlements.unshift(stl);
    const group = state.groups.find(function (g) { return g.id === stl.groupId; });
    const fromM = group && group.members.find(function (m) { return m.id === stl.fromId; });
    const toM = group && group.members.find(function (m) { return m.id === stl.toId; });
    logActivity(
      stl.groupId,
      (fromM ? fromM.name : 'Member') + ' paid ' +
      global.SplitSmart.Calc.formatINR(stl.amount, state.settings.currencySymbol) +
      ' to ' + (toM ? toM.name : 'Member') + ' (Settled).'
    );
    saveState(state);
    return stl;
  }

  function deleteSettlement(settlementId) {
    const idx = state.settlements.findIndex(function (s) { return s.id === settlementId; });
    if (idx === -1) return null;
    const removed = state.settlements[idx];
    state.settlements.splice(idx, 1);
    logActivity(removed.groupId, 'Removed settlement record of ' +
      global.SplitSmart.Calc.formatINR(removed.amount, state.settings.currencySymbol) + '.');
    saveState(state);
    return removed;
  }

  function updateSettings(newSettings) {
    state.settings = Object.assign({}, state.settings, newSettings);
    saveState(state);
  }

  function resetToSampleData() {
    state = createSampleData();
    saveState(state);
    return state;
  }

  function clearAllData() {
    state = {
      activeGroupId: null,
      settings: Object.assign({}, state.settings),
      groups: [],
      expenses: [],
      settlements: [],
      activities: []
    };
    saveState(state);
    return state;
  }

  function importStateJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.expenses)) {
      throw new Error('Invalid SplitSmart backup JSON format.');
    }
    state = {
      activeGroupId: parsed.activeGroupId || (parsed.groups[0] ? parsed.groups[0].id : null),
      settings: parsed.settings || { userName: 'Aarav', currencySymbol: '₹', showDecimals: true },
      groups: parsed.groups,
      expenses: parsed.expenses,
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : []
    };
    saveState(state);
    return state;
  }

  global.SplitSmart = global.SplitSmart || {};
  global.SplitSmart.Store = {
    getState: getState,
    getActiveGroup: getActiveGroup,
    setActiveGroup: setActiveGroup,
    getGroupExpenses: getGroupExpenses,
    getGroupSettlements: getGroupSettlements,
    createGroup: createGroup,
    updateGroup: updateGroup,
    deleteGroup: deleteGroup,
    addMember: addMember,
    renameMember: renameMember,
    canRemoveMember: canRemoveMember,
    removeMember: removeMember,
    addExpense: addExpense,
    updateExpense: updateExpense,
    deleteExpense: deleteExpense,
    addSettlement: addSettlement,
    deleteSettlement: deleteSettlement,
    updateSettings: updateSettings,
    resetToSampleData: resetToSampleData,
    clearAllData: clearAllData,
    importStateJSON: importStateJSON
  };
})(window);
