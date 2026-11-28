
using employee360 from '../db/schema';

@path: 'hr'
service HRService {

    entity Departments as projection on employee360.Departments;

    entity Employees as projection on employee360.Employees;

    entity LeaveRequests as projection on employee360.LeaveRequests;

    entity LeaveBalances as projection on employee360.LeaveBalances;

    entity Attendance as projection on employee360.Attendance;

    entity Payroll as projection on employee360.Payroll;

    @readonly
    entity ApprovalHistory as projection on employee360.ApprovalHistory;

    type DashboardResult {
        totalEmployees   : Integer;
        activeEmployees  : Integer;
        totalDepartments : Integer;
        pendingLeaves    : Integer;
        approvedLeaves   : Integer;
        rejectedLeaves   : Integer;
        todayAttendance  : Integer;
        totalPayroll     : Decimal(15,2);
    }

    action approveLeave(
        ID : UUID,
        actionBy : String
    );

    action rejectLeave(
        ID : UUID,
        rejectionReason : String,
        actionBy : String
    );

    function getHRDashboard() returns DashboardResult;
}
