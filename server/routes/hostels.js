const express = require('express');
const router = express.Router();
const Hostel = require('../models/Hostel');
const HostelAllocation = require('../models/HostelAllocation');
const { auth } = require('../middleware/auth');

// Get all hostels
router.get('/', auth, async (req, res) => {
  try {
    const hostels = await Hostel.find({ isActive: true })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(hostels);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get hostel by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const hostel = await Hostel.findById(req.params.id)
      .populate('createdBy', 'name email');
    
    if (!hostel) {
      return res.status(404).json({ message: 'Hostel not found' });
    }

    res.json(hostel);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new hostel
router.post('/', auth, async (req, res) => {
  try {
    if (!['admin', 'hostel_manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to create hostels' });
    }

    const hostelData = {
      ...req.body,
      createdBy: req.user.id
    };

    const hostel = new Hostel(hostelData);
    await hostel.save();

    res.status(201).json(hostel);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update hostel
router.put('/:id', auth, async (req, res) => {
  try {
    if (!['admin', 'hostel_manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const hostel = await Hostel.findById(req.params.id);
    if (!hostel) {
      return res.status(404).json({ message: 'Hostel not found' });
    }

    Object.assign(hostel, req.body);
    await hostel.save();

    res.json(hostel);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get hostel allocations
router.get('/:id/allocations', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const filter = { hostelId: req.params.id };
    
    if (status) filter.allocationStatus = status;

    const allocations = await HostelAllocation.find(filter)
      .populate('admissionId', 'firstName lastName email phone')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await HostelAllocation.countDocuments(filter);

    res.json({
      allocations,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Allocate hostel to student
router.post('/:id/allocate', auth, async (req, res) => {
  try {
    if (!['admin', 'hostel_manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to allocate hostels' });
    }

    const { studentId, admissionId, roomNumber, floorNumber, checkInDate } = req.body;

    const hostel = await Hostel.findById(req.params.id);
    if (!hostel) {
      return res.status(404).json({ message: 'Hostel not found' });
    }

    // Check if room is available
    const existingAllocation = await HostelAllocation.findOne({
      hostelId: req.params.id,
      roomNumber,
      allocationStatus: { $in: ['Allocated', 'Active'] }
    });

    if (existingAllocation) {
      return res.status(400).json({ message: 'Room is already allocated' });
    }

    const allocationData = {
      studentId,
      admissionId,
      hostelId: req.params.id,
      roomNumber,
      floorNumber,
      checkInDate,
      monthlyRent: hostel.monthlyRent,
      securityDeposit: hostel.securityDeposit,
      maintenanceFee: hostel.maintenanceFee,
      totalAmount: hostel.monthlyRent + hostel.securityDeposit + hostel.maintenanceFee,
      createdBy: req.user.id
    };

    const allocation = new HostelAllocation(allocationData);
    await allocation.save();

    // Update hostel occupancy
    hostel.currentOccupancy += 1;
    await hostel.save();

    res.status(201).json(allocation);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update allocation status
router.patch('/allocations/:allocationId/status', auth, async (req, res) => {
  try {
    if (!['admin', 'hostel_manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { status, checkOutDate } = req.body;
    const allocation = await HostelAllocation.findById(req.params.allocationId);
    
    if (!allocation) {
      return res.status(404).json({ message: 'Allocation not found' });
    }

    allocation.allocationStatus = status;
    if (checkOutDate) allocation.checkOutDate = checkOutDate;
    await allocation.save();

    // If student is vacating, update hostel occupancy
    if (status === 'Vacated') {
      const hostel = await Hostel.findById(allocation.hostelId);
      if (hostel) {
        hostel.currentOccupancy = Math.max(0, hostel.currentOccupancy - 1);
        await hostel.save();
      }
    }

    res.json(allocation);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Get hostel statistics
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const hostels = await Hostel.find({ isActive: true });
    const allocations = await HostelAllocation.find();

    const stats = {
      totalHostels: hostels.length,
      totalCapacity: hostels.reduce((sum, h) => sum + h.totalCapacity, 0),
      totalOccupancy: hostels.reduce((sum, h) => sum + h.currentOccupancy, 0),
      totalAvailable: hostels.reduce((sum, h) => sum + h.availableSpots, 0),
      occupancyRate: 0
    };

    if (stats.totalCapacity > 0) {
      stats.occupancyRate = (stats.totalOccupancy / stats.totalCapacity) * 100;
    }

    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete hostel
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!['admin', 'hostel_manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const hostel = await Hostel.findById(req.params.id);
    if (!hostel) {
      return res.status(404).json({ message: 'Hostel not found' });
    }

    // Check if there are active allocations
    const activeAllocations = await HostelAllocation.countDocuments({
      hostelId: req.params.id,
      allocationStatus: { $in: ['Allocated', 'Active'] }
    });

    if (activeAllocations > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete hostel with active allocations' 
      });
    }

    hostel.isActive = false;
    await hostel.save();

    res.json({ message: 'Hostel deactivated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
