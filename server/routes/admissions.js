const express = require('express');
const router = express.Router();
const Admission = require('../models/Admission');
const { auth } = require('../middleware/auth');

// Get all admissions with filtering and pagination
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, course, branch, academicYear } = req.query;
    const filter = {};
    
    if (status) filter.admissionStatus = status;
    if (course) filter.course = course;
    if (branch) filter.branch = branch;
    if (academicYear) filter.academicYear = academicYear;

    const admissions = await Admission.find(filter)
      .populate('createdBy', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Admission.countDocuments(filter);

    res.json({
      admissions,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get admission by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const admission = await Admission.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('reviewedBy', 'name email');
    
    if (!admission) {
      return res.status(404).json({ message: 'Admission not found' });
    }

    res.json(admission);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new admission
router.post('/', auth, async (req, res) => {
  try {
    const admissionData = {
      ...req.body,
      createdBy: req.user.id
    };

    const admission = new Admission(admissionData);
    await admission.save();

    res.status(201).json(admission);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update admission
router.put('/:id', auth, async (req, res) => {
  try {
    const admission = await Admission.findById(req.params.id);
    
    if (!admission) {
      return res.status(404).json({ message: 'Admission not found' });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user.role !== 'admission_officer' && 
        admission.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    Object.assign(admission, req.body);
    await admission.save();

    res.json(admission);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Review admission
router.patch('/:id/review', auth, async (req, res) => {
  try {
    const { status, notes } = req.body;
    
    if (!['admin', 'admission_officer', 'registrar'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to review admissions' });
    }

    const admission = await Admission.findById(req.params.id);
    if (!admission) {
      return res.status(404).json({ message: 'Admission not found' });
    }

    admission.admissionStatus = status;
    admission.reviewedBy = req.user.id;
    admission.reviewNotes = notes;
    await admission.save();

    res.json(admission);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete admission
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!['admin', 'admission_officer'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const admission = await Admission.findById(req.params.id);
    if (!admission) {
      return res.status(404).json({ message: 'Admission not found' });
    }

    await Admission.findByIdAndDelete(req.params.id);
    res.json({ message: 'Admission deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get admission statistics
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const stats = await Admission.aggregate([
      {
        $group: {
          _id: '$admissionStatus',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalAdmissions = await Admission.countDocuments();
    const currentYear = new Date().getFullYear();
    const currentYearAdmissions = await Admission.countDocuments({
      academicYear: currentYear.toString()
    });

    res.json({
      statusBreakdown: stats,
      totalAdmissions,
      currentYearAdmissions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
