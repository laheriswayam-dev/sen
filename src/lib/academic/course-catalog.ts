/**
 * EDU-INSIGHT — MIT-ADT University B.Tech CSE Course Catalog
 *
 * Provides the curriculum course catalog by semester and specialization track.
 * Used for synthetic demo course-grade generation and academic credit calculations.
 */

export interface CatalogCourse {
  courseCode: string;
  courseName: string;
  credits: number;
}

export interface SemesterCatalog {
  semester: number;
  academicYear: "FY" | "SY" | "TY" | "Final Year";
  coreCourses: CatalogCourse[];
  trackCourses?: Record<string, CatalogCourse[]>;
}

export const MIT_ADT_CSE_CURRICULUM: Record<number, SemesterCatalog> = {
  1: {
    semester: 1,
    academicYear: "FY",
    coreCourses: [
      { courseCode: "CS101", courseName: "Engineering Mathematics I", credits: 4 },
      { courseCode: "CS102", courseName: "Engineering Physics", credits: 4 },
      { courseCode: "CS103", courseName: "Basic Electrical & Electronics Engineering", credits: 3 },
      { courseCode: "CS104", courseName: "Programming & Problem Solving in C", credits: 4 },
      { courseCode: "CS105", courseName: "Engineering Graphics & Design Lab", credits: 2 },
    ],
  },
  2: {
    semester: 2,
    academicYear: "FY",
    coreCourses: [
      { courseCode: "CS106", courseName: "Engineering Mathematics II", credits: 4 },
      { courseCode: "CS107", courseName: "Object-Oriented Programming with C++", credits: 4 },
      { courseCode: "CS108", courseName: "Basic Mechanical Engineering", credits: 3 },
      { courseCode: "CS109", courseName: "Digital Electronics & Logic Design", credits: 4 },
      { courseCode: "CS110", courseName: "Environmental Science & Engineering", credits: 2 },
    ],
  },
  3: {
    semester: 3,
    academicYear: "SY",
    coreCourses: [
      { courseCode: "CS201", courseName: "Data Structures & Algorithms", credits: 4 },
      { courseCode: "CS202", courseName: "Discrete Mathematics", credits: 3 },
      { courseCode: "CS203", courseName: "Computer Organization & Architecture", credits: 3 },
      { courseCode: "CS204", courseName: "Principles of Programming Languages", credits: 3 },
      { courseCode: "CS205", courseName: "Data Structures Laboratory", credits: 2 },
    ],
  },
  4: {
    semester: 4,
    academicYear: "SY",
    coreCourses: [
      { courseCode: "CS206", courseName: "Design & Analysis of Algorithms", credits: 4 },
      { courseCode: "CS207", courseName: "Database Management Systems", credits: 4 },
      { courseCode: "CS208", courseName: "Operating Systems", credits: 3 },
      { courseCode: "CS209", courseName: "Theory of Computation", credits: 3 },
      { courseCode: "CS210", courseName: "Database Systems Laboratory", credits: 2 },
    ],
  },
  5: {
    semester: 5,
    academicYear: "TY",
    coreCourses: [
      { courseCode: "CS301", courseName: "Computer Networks", credits: 4 },
      { courseCode: "CS302", courseName: "Software Engineering & Agile", credits: 3 },
      { courseCode: "CS305", courseName: "Computer Networks & Security Lab", credits: 2 },
    ],
    trackCourses: {
      "Artificial Intelligence and Analytics (AIA)": [
        { courseCode: "AI301", courseName: "Artificial Intelligence & Search", credits: 4 },
        { courseCode: "AI302", courseName: "Machine Learning Foundations", credits: 4 },
      ],
      "Computer Science and Engineering — Core": [
        { courseCode: "CS303", courseName: "Microprocessors & Interfacing", credits: 4 },
        { courseCode: "CS304", courseName: "Advanced Data Structures", credits: 4 },
      ],
      "Blockchain Technology": [
        { courseCode: "BC301", courseName: "Cryptography & Network Security", credits: 4 },
        { courseCode: "BC302", courseName: "Blockchain Fundamentals", credits: 4 },
      ],
      "Cloud Computing": [
        { courseCode: "CC301", courseName: "Cloud Infrastructure & Virtualization", credits: 4 },
        { courseCode: "CC302", courseName: "Distributed Systems Concepts", credits: 4 },
      ],
      "Cybersecurity": [
        { courseCode: "CY301", courseName: "Applied Cryptography", credits: 4 },
        { courseCode: "CY302", courseName: "Information Security Principles", credits: 4 },
      ],
      "Data Science": [
        { courseCode: "DS301", courseName: "Statistical Inference for Data Science", credits: 4 },
        { courseCode: "DS302", courseName: "Data Mining & Warehousing", credits: 4 },
      ],
    },
  },
  6: {
    semester: 6,
    academicYear: "TY",
    coreCourses: [
      { courseCode: "CS306", courseName: "Web Technologies & Frameworks", credits: 3 },
      { courseCode: "CS307", courseName: "Compiler Design", credits: 3 },
      { courseCode: "CS310", courseName: "Mini Project / Capstone Phase I", credits: 2 },
    ],
    trackCourses: {
      "Artificial Intelligence and Analytics (AIA)": [
        { courseCode: "AI303", courseName: "Deep Learning & Neural Networks", credits: 4 },
        { courseCode: "AI304", courseName: "Natural Language Processing", credits: 4 },
      ],
      "Computer Science and Engineering — Core": [
        { courseCode: "CS308", courseName: "Advanced Operating Systems", credits: 4 },
        { courseCode: "CS309", courseName: "High Performance Computing", credits: 4 },
      ],
      "Blockchain Technology": [
        { courseCode: "BC303", courseName: "Smart Contracts & Ethereum", credits: 4 },
        { courseCode: "BC304", courseName: "Decentralized Applications", credits: 4 },
      ],
      "Cloud Computing": [
        { courseCode: "CC303", courseName: "Cloud Native Architecture", credits: 4 },
        { courseCode: "CC304", courseName: "DevOps & Containerization", credits: 4 },
      ],
      "Cybersecurity": [
        { courseCode: "CY303", courseName: "Ethical Hacking & Penetration Testing", credits: 4 },
        { courseCode: "CY304", courseName: "Cyber Forensics & Incident Response", credits: 4 },
      ],
      "Data Science": [
        { courseCode: "DS303", courseName: "Big Data Analytics & Spark", credits: 4 },
        { courseCode: "DS304", courseName: "Data Visualization & BI", credits: 4 },
      ],
    },
  },
  7: {
    semester: 7,
    academicYear: "Final Year",
    coreCourses: [
      { courseCode: "CS403", courseName: "Major Project Phase I", credits: 4 },
      { courseCode: "CS404", courseName: "Professional Ethics & Cyber Law", credits: 2 },
    ],
    trackCourses: {
      "Artificial Intelligence and Analytics (AIA)": [
        { courseCode: "AI401", courseName: "Computer Vision Systems", credits: 4 },
        { courseCode: "AI402", courseName: "Reinforcement Learning", credits: 3 },
      ],
      "Computer Science and Engineering — Core": [
        { courseCode: "CS401", courseName: "Distributed Computing & Cloud", credits: 4 },
        { courseCode: "CS402", courseName: "Quantum Computing Concepts", credits: 3 },
      ],
      "Blockchain Technology": [
        { courseCode: "BC401", courseName: "Enterprise Blockchain & Hyperledger", credits: 4 },
        { courseCode: "BC402", courseName: "DeFi & Tokenomics", credits: 3 },
      ],
      "Cloud Computing": [
        { courseCode: "CC401", courseName: "Serverless & Multi-Cloud Architecture", credits: 4 },
        { courseCode: "CC402", courseName: "Cloud Security & Governance", credits: 3 },
      ],
      "Cybersecurity": [
        { courseCode: "CY401", courseName: "Network Defense & Threat Hunting", credits: 4 },
        { courseCode: "CY402", courseName: "Security Operations Center Practices", credits: 3 },
      ],
      "Data Science": [
        { courseCode: "DS401", courseName: "Predictive Analytics & Time Series", credits: 4 },
        { courseCode: "DS402", courseName: "AI in Enterprise Analytics", credits: 3 },
      ],
    },
  },
  8: {
    semester: 8,
    academicYear: "Final Year",
    coreCourses: [
      { courseCode: "CS406", courseName: "Major Project Phase II & Industry Internship", credits: 8 },
    ],
    trackCourses: {
      "Artificial Intelligence and Analytics (AIA)": [
        { courseCode: "AI403", courseName: "Generative AI & LLM Systems", credits: 4 },
      ],
      "Computer Science and Engineering — Core": [
        { courseCode: "CS405", courseName: "Software Architecture & Microservices", credits: 4 },
      ],
      "Blockchain Technology": [
        { courseCode: "BC403", courseName: "Blockchain Security & Scalability", credits: 4 },
      ],
      "Cloud Computing": [
        { courseCode: "CC403", courseName: "Edge Computing & Cloud IoT", credits: 4 },
      ],
      "Cybersecurity": [
        { courseCode: "CY403", courseName: "Cloud & IoT Security", credits: 4 },
      ],
      "Data Science": [
        { courseCode: "DS403", courseName: "Deep Learning for NLP & Vision", credits: 4 },
      ],
    },
  },
};

/**
 * Retrieves the enrolled courses for a given semester and optional track.
 */
export function getCoursesForSemester(semester: number, track?: string): CatalogCourse[] {
  const semConfig = MIT_ADT_CSE_CURRICULUM[semester];
  if (!semConfig) return [];

  const courses = [...semConfig.coreCourses];
  if (semConfig.trackCourses) {
    if (track && semConfig.trackCourses[track]) {
      courses.push(...semConfig.trackCourses[track]);
    } else {
      // Default to CSE Core track
      const defaultTrack = "Computer Science and Engineering — Core";
      if (semConfig.trackCourses[defaultTrack]) {
        courses.push(...semConfig.trackCourses[defaultTrack]);
      }
    }
  }
  return courses;
}
