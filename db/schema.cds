
namespace employee360;

using { cuid, managed } from '@sap/cds/common';

entity Departments : cuid, managed {
    departmentCode : String(20) not null;
    departmentName : String(100) not null;
    description    : String(255);

    departmentHead : Association to Employees;

    employees : Association to many Employees
        on employees.department = $self;
}

entity Employees : cuid, managed {
    employeeCode     : String(20) not null;
    firstName        : String(60) not null;
    lastName         : String(60) not null;
    email            : String(150) not null;
    phone            : String(20);
    gender           : String(20);
    dateOfBirth      : Date;
    joiningDate      : Date not null;
    designation      : String(100) not null;
    employmentStatus : String(20) default 'ACTIVE';
    salary           : Decimal(12,2) default 0;
    address          : String(255);
    city             : String(100);
    state            : String(100);
    postalCode       : String(10);

    department : Association to Departments;
    manager    : Association to Employees;
}

entity LeaveRequests : cuid, managed {
    leaveType       : String(40) not null;
    fromDate        : Date not null;
    toDate          : Date not null;
    reason          : String(500) not null;
    status          : String(20) default 'PENDING';
    approvedBy      : String(100);
    rejectionReason : String(500);

    employee : Association to Employees not null;
}

entity LeaveBalances : cuid, managed {
    year             : Integer not null;
    annualAllocation : Integer default 12;
    usedDays         : Integer default 0;
    remainingDays    : Integer default 12;

    employee : Association to Employees not null;
}

entity Attendance : cuid, managed {
    attendanceDate : Date not null;
    checkIn        : Time;
    checkOut       : Time;
    workingHours   : Decimal(5,2) default 0;
    status         : String(20) default 'PRESENT';
    remarks        : String(255);

    employee : Association to Employees not null;
}

entity Payroll : cuid, managed {
    salaryMonth   : String(7) not null;
    basicSalary   : Decimal(12,2) default 0;
    allowances    : Decimal(12,2) default 0;
    deductions    : Decimal(12,2) default 0;
    netSalary     : Decimal(12,2) default 0;
    paymentStatus : String(20) default 'PENDING';
    paymentDate   : Date;

    employee : Association to Employees not null;
}

entity ApprovalHistory : cuid, managed {
    entityName     : String(100) not null;
    entityID       : String(36) not null;
    action         : String(30) not null;
    previousStatus : String(30);
    newStatus      : String(30);
    comments       : String(500);
    actionBy       : String(100);
    actionAt       : Timestamp;
}

entity AuthUsers : cuid, managed {
    username      : String(80) not null;
    passwordHash  : String(255) not null;
    firstName     : String(80) not null;
    lastName      : String(80);
    role          : String(20) not null;
    isActive      : Boolean default true;
}

entity AuthSessions : cuid, managed {
    tokenHash     : String(64) not null;
    user          : Association to AuthUsers not null;
    expiresAt     : Timestamp not null;
}