import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/authContext';
import DashboardLayout from '../components/DashboardLayout';
import {
  UserPlus,
  DollarSign,
  Building,
  ClipboardList,
  Eye,
  Download,
  Calendar,
  CheckCircle,
  Clock,
  AlertCircle,
  FileText,
  Receipt,
  MapPin,
  Phone,
  Mail
} from 'lucide-react';

const StudentERPView = () => {
  const { user } = useAuth();
  const [studentData, setStudentData] = useState({
    admission: null,
    fees: [],
    hostel: null,
    examinations: []
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchStudentData();
  }, []);

  const fetchStudentData = async () => {
    try {
      setLoading(true);
      
      // Fetch student's admission data
      const admissionResponse = await fetch('/api/erp/admissions');
      const admissionData = await admissionResponse.json();
      const studentAdmission = admissionData.admissions?.find(admission => 
        admission.email === user?.email
      );

      // Fetch student's fee data
      const feesResponse = await fetch(`/api/erp/fees?studentId=${user?.email}`);
      const feesData = await feesResponse.json();

      // Fetch student's hostel allocation
      const hostelsResponse = await fetch('/api/erp/hostels');
      const hostelsData = await hostelsResponse.json();
      const studentHostel = hostelsData.find(hostel => 
        hostel.allocations?.some(allocation => allocation.studentId === user?.email)
      );

      // Fetch student's examinations
      const examsResponse = await fetch('/api/erp/examinations');
      const examsData = await examsResponse.json();

      setStudentData({
        admission: studentAdmission,
        fees: feesData.fees || [],
        hostel: studentHostel,
        examinations: examsData.examinations || []
      });
    } catch (error) {
      console.error('Error fetching student data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Approved':
      case 'Paid':
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'Pending': return 'bg-yellow-100 text-yellow-800';
      case 'Rejected':
      case 'Overdue': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Approved':
      case 'Paid':
      case 'Completed': return <CheckCircle className="w-4 h-4" />;
      case 'Pending': return <Clock className="w-4 h-4" />;
      case 'Rejected':
      case 'Overdue': return <AlertCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border border-gray-200 dark:border-gray-700">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            My Academic Information
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            View your admission, fees, hostel, and examination details
          </p>
        </div>

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700">
          <div className="border-b border-gray-200 dark:border-gray-700">
            <nav className="flex space-x-8 px-6">
              {[
                { id: 'overview', label: 'Overview', icon: <FileText className="w-4 h-4" /> },
                { id: 'admission', label: 'Admission', icon: <UserPlus className="w-4 h-4" /> },
                { id: 'fees', label: 'Fees', icon: <DollarSign className="w-4 h-4" /> },
                { id: 'hostel', label: 'Hostel', icon: <Building className="w-4 h-4" /> },
                { id: 'examinations', label: 'Examinations', icon: <ClipboardList className="w-4 h-4" /> }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-4 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  Academic Overview
                </h2>
                
                {/* Quick Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Admission Status</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          {studentData.admission?.admissionStatus || 'Not Available'}
                        </p>
                      </div>
                      <UserPlus className="w-8 h-8 text-primary-600" />
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Total Fees</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          ₹{studentData.fees.reduce((sum, fee) => sum + (fee.totalAmount || 0), 0).toLocaleString()}
                        </p>
                      </div>
                      <DollarSign className="w-8 h-8 text-green-600" />
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Hostel Status</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          {studentData.hostel ? 'Allocated' : 'Not Allocated'}
                        </p>
                      </div>
                      <Building className="w-8 h-8 text-purple-600" />
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Upcoming Exams</p>
                        <p className="text-lg font-semibold text-gray-900 dark:text-white">
                          {studentData.examinations.filter(exam => 
                            new Date(exam.examDate) > new Date() && exam.examStatus === 'Scheduled'
                          ).length}
                        </p>
                      </div>
                      <Calendar className="w-8 h-8 text-orange-600" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'admission' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  Admission Details
                </h2>
                
                {studentData.admission ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-2">
                        Personal Information
                      </h3>
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <UserPlus className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">Name:</span>
                          <span className="font-medium">{studentData.admission.firstName} {studentData.admission.lastName}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Mail className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">Email:</span>
                          <span className="font-medium">{studentData.admission.email}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Phone className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">Phone:</span>
                          <span className="font-medium">{studentData.admission.phone}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Calendar className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">DOB:</span>
                          <span className="font-medium">{new Date(studentData.admission.dateOfBirth).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-2">
                        Academic Information
                      </h3>
                      <div className="space-y-2">
                        <div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Course:</span>
                          <span className="font-medium ml-2">{studentData.admission.course}</span>
                        </div>
                        <div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Branch:</span>
                          <span className="font-medium ml-2">{studentData.admission.branch}</span>
                        </div>
                        <div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Semester:</span>
                          <span className="font-medium ml-2">{studentData.admission.semester}</span>
                        </div>
                        <div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Academic Year:</span>
                          <span className="font-medium ml-2">{studentData.admission.academicYear}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <UserPlus className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400">No admission data found</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'fees' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  Fee Details
                </h2>
                
                {studentData.fees.length > 0 ? (
                  <div className="space-y-4">
                    {studentData.fees.map((fee, index) => (
                      <div key={index} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                              {fee.course} - {fee.branch}
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              Semester {fee.semester} - {fee.academicYear}
                            </p>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-sm font-medium flex items-center space-x-1 ${getStatusColor(fee.feeStatus)}`}>
                            {getStatusIcon(fee.feeStatus)}
                            <span>{fee.feeStatus}</span>
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Total Amount</p>
                            <p className="text-lg font-semibold text-gray-900 dark:text-white">
                              ₹{fee.totalAmount?.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Paid Amount</p>
                            <p className="text-lg font-semibold text-green-600">
                              ₹{fee.paidAmount?.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-sm text-gray-600 dark:text-gray-400">Pending Amount</p>
                            <p className="text-lg font-semibold text-red-600">
                              ₹{fee.pendingAmount?.toLocaleString()}
                            </p>
                          </div>
                        </div>
                        
                        <div className="mt-4 flex space-x-2">
                          <button className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2">
                            <Receipt className="w-4 h-4" />
                            <span>Download Receipt</span>
                          </button>
                          <button className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors flex items-center space-x-2">
                            <Eye className="w-4 h-4" />
                            <span>View Details</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400">No fee data found</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'hostel' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  Hostel Information
                </h2>
                
                {studentData.hostel ? (
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                          {studentData.hostel.name}
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {studentData.hostel.type} Hostel
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                        Allocated
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <MapPin className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">Address:</span>
                          <span className="font-medium">{studentData.hostel.address?.city}, {studentData.hostel.address?.state}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Phone className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-600 dark:text-gray-400">Contact:</span>
                          <span className="font-medium">{studentData.hostel.contactNumber}</span>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Monthly Rent:</span>
                          <span className="font-medium ml-2">₹{studentData.hostel.monthlyRent?.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">Security Deposit:</span>
                          <span className="font-medium ml-2">₹{studentData.hostel.securityDeposit?.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Building className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400">No hostel allocation found</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'examinations' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  Examination Schedule
                </h2>
                
                {studentData.examinations.length > 0 ? (
                  <div className="space-y-4">
                    {studentData.examinations.map((exam, index) => (
                      <div key={index} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                              {exam.examName}
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              {exam.subject} - {exam.examType}
                            </p>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-sm font-medium flex items-center space-x-1 ${getStatusColor(exam.examStatus)}`}>
                            {getStatusIcon(exam.examStatus)}
                            <span>{exam.examStatus}</span>
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="flex items-center space-x-2">
                            <Calendar className="w-4 h-4 text-gray-500" />
                            <div>
                              <p className="text-sm text-gray-600 dark:text-gray-400">Date</p>
                              <p className="font-medium">{new Date(exam.examDate).toLocaleDateString()}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4 text-gray-500" />
                            <div>
                              <p className="text-sm text-gray-600 dark:text-gray-400">Time</p>
                              <p className="font-medium">{exam.startTime} - {exam.endTime}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <MapPin className="w-4 h-4 text-gray-500" />
                            <div>
                              <p className="text-sm text-gray-600 dark:text-gray-400">Venue</p>
                              <p className="font-medium">{exam.venue}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <ClipboardList className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 dark:text-gray-400">No examination data found</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default StudentERPView;
