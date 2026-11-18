/**
 * EDU-INSIGHT 2.0 — Authoritative Academic Knowledge Base
 *
 * Module: src/lib/ai/knowledge/academic-knowledge-base.ts
 * Classification: Generated Academic Resources & Grounded Guidance Dossier
 *
 * PROVENANCE & CONTENT CLASSIFICATION:
 * - Content Classification: GENERATED_ACADEMIC_RESOURCE
 * - Source Status: SIMULATED_DEMO
 * - Disclaimer: "ILLUSTRATIVE ACADEMIC RESOURCE — NOT AN OFFICIAL UNIVERSITY ORDINANCE"
 * - Invariant: Zero claims of official university statutory clauses or ATKT ordinance numbers.
 * - Purpose: Provides rich, evidence-grounded curricular, attendance, coursework, mentoring,
 *   and LMS knowledge across CSE, IT, BBA, and institutional governance for Gemma 4 RAG.
 */

import crypto from "crypto";
import type { KnowledgeDocument, KnowledgeChunk, SourceType } from "./types";

interface RawSectionInput {
  heading: string;
  pageNumber?: number;
  content: string;
}

interface RawDocumentInput {
  documentId: string;
  documentTitle: string;
  sourceType: SourceType;
  department: string;
  subjectCode?: string;
  description: string;
  sections: RawSectionInput[];
}

const DISCLAIMER_TEXT =
  "ILLUSTRATIVE ACADEMIC RESOURCE — NOT AN OFFICIAL UNIVERSITY ORDINANCE. Generated for academic intelligence and pedagogical advisory in EDU-INSIGHT.";

function buildDocument(input: RawDocumentInput): KnowledgeDocument {
  const fullText = input.sections
    .map((s) => `[SECTION: ${s.heading}]\n${s.content}`)
    .join("\n\n");

  const docHash = crypto.createHash("sha256").update(fullText, "utf8").digest("hex");

  const chunks: KnowledgeChunk[] = input.sections.map((s, idx) => {
    const chunkText = s.content.trim();
    const chunkHash = crypto.createHash("sha256").update(chunkText, "utf8").digest("hex");
    return {
      chunkId: `${input.documentId}-C${idx + 1}`,
      documentId: input.documentId,
      documentTitle: input.documentTitle,
      sourceType: input.sourceType,
      sourceStatus: "SIMULATED_DEMO",
      subjectCode: input.subjectCode,
      department: input.department,
      sectionHeading: s.heading,
      pageNumber: s.pageNumber || idx + 1,
      content: chunkText,
      contentHash: chunkHash,
      tokenCountEstimate: Math.ceil(chunkText.length / 4),
      isOfficial: false,
      disclaimer: DISCLAIMER_TEXT,
    };
  });

  return {
    documentId: input.documentId,
    documentTitle: input.documentTitle,
    sourceType: input.sourceType,
    sourceStatus: "SIMULATED_DEMO",
    classification: "GENERATED_ACADEMIC_RESOURCE",
    subjectCode: input.subjectCode,
    department: input.department,
    version: "2.0.0",
    effectiveDate: "2025-2026 Academic Year",
    description: input.description,
    rawContent: fullText,
    contentHash: docHash,
    ingestionTimestamp: "2025-08-01T00:00:00.000Z",
    isOfficial: false,
    disclaimer: DISCLAIMER_TEXT,
    chunks,
  };
}

const RAW_DOCUMENTS: RawDocumentInput[] = [
  // =========================================================================
  // 1. CSE & FIRST-YEAR ENGINEERING KNOWLEDGE RESOURCES
  // =========================================================================
  {
    documentId: "DOC-CSE-FY-PROGRAMMING",
    documentTitle: "First-Year Engineering & CSE: Computational Thinking, C Programming & OOP with Java",
    sourceType: "CURRICULUM_GUIDE",
    department: "Computer Science & Engineering",
    subjectCode: "23CSE1101",
    description:
      "Structured pedagogical and remedial study guide for Computational Thinking (23CSE1101), C Programming (23CSE1102R), and Object-Oriented Programming with Java (25CSE1108 / 23CSE2004).",
    sections: [
      {
        heading: "Computational Thinking & Algorithmic Problem Decomposition (23CSE1101)",
        pageNumber: 1,
        content: `Course Code: 23CSE1101 — Computational Thinking.
Learning Objectives: Develop structured problem-solving skills using decomposition, pattern recognition, data abstraction, and step-by-step algorithmic formulation before writing source code.
Fundamental Concepts & Important Topics:
1. Problem Decomposition & Abstraction: Breaking complex real-world requirements into modular sub-tasks, identifying inputs, preconditions, invariants, and expected outputs.
2. Flowcharts & Pseudocode Conventions: Representing sequential execution, conditional branching (if-else, switch-case), and iterative loops (while, for, do-while) using standardized flowchart symbols and structured pseudocode.
3. Dry-Run Trace Tables & Logic Verification: Tracing variable state mutations across loop iterations to verify termination conditions and detect off-by-one boundary defects.
Practical Examples: Designing a dry-run trace table for finding the second largest element in an unsorted list, validating leap-year calendar logic, and simulating binary search bounds.
Common Misconceptions: Conflating assignment (=) with equality comparison (==), neglecting zero/single-element boundary inputs, and writing infinite loops due to missing loop-counter updates.
Suggested Revision Activities: Construct hand-written trace tables for 5 iterative number-theory and array-Accumulation problems weekly before translating pseudocode into C programs.`,
      },
      {
        heading: "Structured C Programming & Memory Management Foundations (23CSE1102R)",
        pageNumber: 2,
        content: `Course Code: 23CSE1102R — C Programming.
Learning Objectives: Master procedural programming in C, including control structures, modular functions, arrays, null-terminated character strings, pointer arithmetic, structures, and dynamic heap memory allocation.
Fundamental Concepts & Important Topics:
1. Control Flow & Modular Functions: Scope and storage classes (auto, static, extern), recursion stack frames, and pass-by-value versus pass-by-reference using pointer parameters.
2. Arrays, Strings & Pointers: Contiguous memory layout of 1D and 2D arrays, pointer dereferencing (*ptr) vs address-of (&var), array-to-pointer decay, and string manipulation functions (strlen, strcpy, strcmp) with explicit null-terminator ('\\0') handling.
3. Dynamic Memory & User-Defined Structures: Struct memory alignment, typedef declarations, file I/O streams (fopen, fprintf, fscanf, fclose), and heap management using malloc, calloc, realloc, and free.
Practical Examples: Implementing a dynamic array of student records using struct and malloc, swapping variables via pointers, and reversing a string in place without auxiliary buffers.
Common Misconceptions: Dereferencing uninitialized or NULL pointers causing segmentation faults, forgetting the address-of operator (&) in scanf calls, buffer overflows from omitting space for the null terminator '\\0', and memory leaks from failing to call free().
Suggested Revision Activities: Complete weekly laboratory debugging drills drawing stack-and-heap memory box diagrams for pointer and struct exercises.`,
      },
      {
        heading: "Object-Oriented Programming with Java (25CSE1108 / 23CSE2004)",
        pageNumber: 3,
        content: `Course Code: 25CSE1108 / 23CSE2004 — Object-Oriented Programming with Java.
Learning Objectives: Apply object-oriented design principles—encapsulation, inheritance, polymorphism, and abstraction—using Java classes, interfaces, exception handling, and collections.
Fundamental Concepts & Important Topics:
1. Classes, Objects & Encapsulation: Constructors, method overloading, access modifiers (private, protected, public), immutable state, and getter/setter contracts.
2. Inheritance, Polymorphism & Interfaces: Superclass-subclass hierarchies (extends, super), runtime method overriding, dynamic method dispatch, abstract classes vs interfaces, and functional interfaces.
3. Exception Handling & Collections Framework: Checked vs unchecked exceptions (try-catch-finally, custom exceptions) and generic data structures (List, ArrayList, Set, HashSet, Map, HashMap) with iterator traversal.
Practical Examples: Modeling a polymorphic university course-enrollment hierarchy with abstract base classes, and aggregating student grade records using HashMap<String, List<Integer>>.
Common Misconceptions: Using reference equality (==) instead of .equals() when comparing String or wrapper objects, catching generic Exception without handling specific failure modes, and triggering ConcurrentModificationException while mutating a collection during iteration.
Suggested Revision Activities: Refactor procedural data-processing scripts into encapsulated Java classes with JUnit boundary test cases.`,
      },
    ],
  },
  {
    documentId: "DOC-FY-ENGINEERING-SCIENCES",
    documentTitle: "First-Year Engineering Sciences: Mathematical Foundations, Engineering Physics & Electrical/Electronics",
    sourceType: "CURRICULUM_GUIDE",
    department: "All Departments",
    subjectCode: "23ASH1103",
    description:
      "First-year engineering curriculum and remedial diagnostic guide for Mathematical Foundations (23ASH1103 / 23ASH1108), Engineering Physics (23ASH1105), and Electrical and Electronics Engineering (23CSE1104).",
    sections: [
      {
        heading: "Mathematical Foundations for Computing & Linear Algebra (23ASH1103 / 23ASH1108)",
        pageNumber: 1,
        content: `Course Code: 23ASH1103 / 23ASH1108 — Mathematical Foundations for Computing - I / Linear Algebra and Calculus.
Learning Objectives: Build analytical fluency in matrix algebra, linear systems, eigenvalues, differential calculus, and multivariable optimization required for engineering and computing disciplines.
Fundamental Concepts & Important Topics:
1. Matrices & Linear Systems: Rank of a matrix via row-echelon reduction, consistency of non-homogeneous linear systems (Rouche-Capelli theorem), Gauss elimination, and Gauss-Jordan inverse computation.
2. Eigenvalues, Eigenvectors & Diagonalization: Characteristic polynomials det(A - lambda*I) = 0, algebraic vs geometric multiplicity, Cayley-Hamilton theorem, and orthogonal transformations.
3. Differential & Multivariable Calculus: Mean value theorems, Taylor and Maclaurin series expansions, partial derivatives, Jacobian determinants, and maxima/minima using Lagrange multipliers.
Practical Examples: Solving a 3-variable circuit current system using Gaussian elimination, and computing eigenvalues/eigenvectors of a 3x3 transformation matrix.
Common Misconceptions: Arithmetic sign slips during elementary row operations, assuming every square matrix is invertible without checking det(A) != 0, and omitting inner-function derivatives when applying the multivariable chain rule.
Suggested Revision Activities: Solve 10 step-by-step matrix reduction and eigenvalue problem sets weekly, verifying each step by substituting eigenvectors back into A*v = lambda*v.`,
      },
      {
        heading: "Engineering Physics: Wave Optics, Quantum Mechanics & Semiconductors (23ASH1105)",
        pageNumber: 2,
        content: `Course Code: 23ASH1105 — Engineering Physics.
Learning Objectives: Understand physical principles governing wave optics, lasers, quantum mechanics, and semiconductor band theory underlying modern computing and electronic hardware.
Fundamental Concepts & Important Topics:
1. Wave Optics & Lasers: Thin-film interference (constructive and destructive path-difference conditions), Fraunhofer diffraction grating resolving power, polarization, Einstein's A and B coefficients, population inversion, He-Ne and semiconductor lasers, and optical fiber numerical aperture.
2. Quantum Mechanics Foundations: Wave-particle duality, de Broglie matter wavelength, Heisenberg uncertainty principle, wave function normalization, and time-independent 1D Schrodinger equation for a particle in an infinite potential well.
3. Semiconductor Physics: Intrinsic and extrinsic semiconductors, Fermi-Dirac distribution, Fermi energy level shifts with doping and temperature, Hall effect voltage derivation, and p-n junction carrier transport.
Practical Examples: Calculating energy levels and wavelengths for a quantum particle in a 1D box, and determining carrier concentration and mobility from Hall coefficient measurements.
Common Misconceptions: Failing to convert electron-volts (eV) to Joules (J) or Angstroms/nanometers to meters in quantum/optical formulas, and forgetting the additional lambda/2 phase shift upon reflection from a denser medium in thin-film interference.
Suggested Revision Activities: Maintain a unit-consistent formula sheet and complete 8 numerical derivation problems per module focusing on quantum well energies, numerical aperture, and Hall effect calculations.`,
      },
      {
        heading: "Electrical and Electronics Engineering Fundamentals (23CSE1104)",
        pageNumber: 3,
        content: `Course Code: 23CSE1104 — Electrical and Electronics Engineering.
Learning Objectives: Analyze DC and AC electrical networks, single-phase transformers, and foundational semiconductor electronic circuits (diodes, BJTs, MOSFETs, and digital logic gates).
Fundamental Concepts & Important Topics:
1. DC Network Theorems: Ohm's law, Kirchhoff's Current Law (KCL) and Voltage Law (KVL), Mesh and Nodal analysis, Superposition theorem, and Thevenin's and Norton's equivalent circuit reductions.
2. Single-Phase & Three-Phase AC Circuits: Sinusoidal waveform RMS and average values, phasor representation of R-L-C series and parallel circuits, complex impedance Z = R + j(XL - XC), real/reactive/apparent power, power factor correction, and series/parallel resonance.
3. Transformers & Semiconductor Devices: Ideal and practical transformer等效 EMF equations and efficiency, p-n junction diode half-wave and bridge rectifiers, BJT CE configuration load-line biasing, MOSFET switching, and Boolean logic gate truth tables.
Practical Examples: Finding current through a load resistor using Thevenin's equivalent voltage (Vth) and resistance (Rth), and computing impedance, phase angle, and power factor in a series RLC circuit.
Common Misconceptions: Reversing voltage polarity signs in KVL mesh loops, deactivating independent voltage sources as open circuits instead of short circuits during Thevenin resistance calculation, and adding AC voltages algebraically instead of vectorially (phasor sum).
Suggested Revision Activities: Practice drawing step-by-step circuit redraws for Thevenin/Superposition problems and construct phasor triangles for RLC AC networks.`,
      },
    ],
  },
  {
    documentId: "DOC-SYNTH-CS-CURR-01",
    documentTitle: "Computer Science: Algorithms & Data Structures Remediation Guide",
    sourceType: "CURRICULUM_GUIDE",
    department: "Computer Science & Engineering",
    subjectCode: "23CS501",
    description: "Pedagogical breakdown of Design and Analysis of Algorithms (23CS501 / CS206 / 21BTCS001) and Data Structures (23CS301 / CS201 / 23CSE2002).",
    sections: [
      {
        heading: "Core Algorithms & Complexity Analysis (23CS501 / CS206 / 21BTCS001)",
        pageNumber: 1,
        content: `Course Code: 23CS501 / CS206 / 21BTCS001 — Design and Analysis of Algorithms.
Core Concepts: Asymptotic time and space complexity analysis (Big-O, Big-Omega, Big-Theta notation), recurrence relation solving via Master Theorem, divide-and-conquer strategies, greedy optimization, dynamic programming memoization, and graph exploration algorithms (Breadth-First Search and Depth-First Search).
Common Conceptual Difficulties:
1. Dynamic Programming: Students struggle with identifying overlapping subproblems, defining optimal substructure, and constructing state-transition tables for problems such as 0/1 Knapsack, Matrix Chain Multiplication, and Longest Common Subsequence.
2. Asymptotic Recurrences: Inability to expand recursion trees or correctly apply substitution methods when divide-and-conquer branching factors violate simple Master Theorem conditions.
3. Graph Algorithms: Understanding edge relaxation invariants in Dijkstra's single-source shortest path and detecting negative weight cycles with Bellman-Ford.
Remediation Guidance: Provide step-by-step state-transition tracing exercises. Require students to visualize recursion trees before coding dynamic programming solutions.`,
      },
      {
        heading: "Data Structures Foundation & Prerequisite Recovery (23CS301 / CS201 / 23CSE2002)",
        pageNumber: 2,
        content: `Course Code: 23CS301 / CS201 / 23CSE2002 — Data Structures and Program Design.
Illustrative Prerequisite Relationship: Serves as the foundational technical prerequisite for 23CS501 Design and Analysis of Algorithms.
Fundamental Principles: Memory layout of linear structures (arrays, linked lists, stacks, queues), pointer manipulations, balanced binary search trees (AVL trees, Red-Black tree rotation rules), priority queues (binary min/max heaps), and hash tables with collision resolution.
Diagnostic Recommendation: When a student records a backlog or critical deficit in 23CS501 Algorithms, mentors should conduct a diagnostic inquiry into fundamental 23CS301 / 23CSE2002 mastery, specifically pointer safety, recursive tree traversals, and heap invariants. Students who cannot implement depth-first tree traversals invariably fail dynamic programming recurrence formulations.`,
      },
      {
        heading: "Examination Preparation & Laboratory Coding Strategies for Algorithms (23CS501)",
        pageNumber: 3,
        content: `Course Code: 23CS501 — Examination Strategy for Algorithms:
Internal and End-Semester assessments evaluate both theoretical proof construction and implementation efficiency.
1. Problem Decomposition: Students should spend the first 10 minutes constructing recurrence equations on paper before implementing code.
2. Test Case Formulations: Emphasize boundary conditions, empty input edge cases, negative weights in graphs, and maximum constraint scaling.
3. Weekly Laboratory Milestones: To clear backlog assessments, students must complete at least 3 diagnostic problem sets weekly covering greedy scheduling, memoized recursion, and topological sorting under mentor supervision.`,
      },
    ],
  },
  {
    documentId: "DOC-CSE-SYSTEMS",
    documentTitle: "Computer Science: Operating Systems & Computer Architecture Guide",
    sourceType: "CURRICULUM_GUIDE",
    department: "Computer Science & Engineering",
    subjectCode: "23CS502",
    description: "Curriculum study and diagnostic support guide for Operating Systems (23CS502 / CS208 / 21BTCS501) and Computer Architecture (CS203 / 23CSE1007).",
    sections: [
      {
        heading: "Operating Systems Principles & Concurrency (23CS502 / CS208 / 21BTCS501)",
        pageNumber: 1,
        content: `Course Code: 23CS502 / CS208 / 21BTCS501 — Operating Systems.
Core Principles: Process management, CPU scheduling algorithms (Round Robin, Multilevel Feedback Queues), process synchronization, inter-process communication (IPC), memory management, and virtual memory paging.
Primary Diagnostic Deficiency Areas:
1. Concurrency & Deadlocks: Thread race conditions, mutual exclusion primitives (semaphores, mutexes, condition variables), classic synchronization problems (Producer-Consumer, Dining Philosophers), and deadlock prevention via Banker's Algorithm.
2. Memory Virtualization: Page table hierarchical structures, Translation Lookaside Buffer (TLB) hit/miss mathematics, and page replacement policies (LRU, Optimal, FIFO) leading to thrashing.
3. File Systems & I/O: Inode data structures, disk head scheduling (SCAN, C-LOOK), and kernel trap transitions.
Remedial Focus: Implement POSIX thread synchronization simulations to physically observe race conditions and resolve them using mutex locks.`,
      },
      {
        heading: "Computer Organization & Architecture Foundations (CS203 / 23CSE1007)",
        pageNumber: 2,
        content: `Course Code: CS203 / 23CSE1007 — Computer Organization and Architecture.
Foundational Concepts: Instruction set architecture (RISC vs CISC), pipelining hazards (data, control, structural hazards), cache mapping mechanisms (direct-mapped, set-associative, fully associative), and memory hierarchy latency.
Diagnostic Insight: Students experiencing confusion in OS memory virtualization often lack comprehension of hardware-level cache indexing, memory bus bandwidth, and address translation hardware. Reviewing byte-addressing calculations restores confidence in virtual memory segmentation.`,
      },
    ],
  },
  {
    documentId: "DOC-CSE-DATABASES",
    documentTitle: "Computer Science: Database Management Systems & Data Engineering",
    sourceType: "CURRICULUM_GUIDE",
    department: "Computer Science & Engineering",
    subjectCode: "23CS504",
    description: "Study and diagnostic guide for Database Management Systems (23CS504 / CS207 / 21BTCS502 / 23CSE2007).",
    sections: [
      {
        heading: "Relational Schema Normalization & SQL Optimization (23CS504 / CS207 / 21BTCS502 / 23CSE2007)",
        pageNumber: 1,
        content: `Course Code: 23CS504 / CS207 / 21BTCS502 / 23CSE2007 — Database Management Systems.
Core Topics: Relational algebra, SQL query optimization, functional dependency theory, relational normalization (1NF, 2NF, 3NF, Boyce-Codd Normal Form BCNF), transaction processing, and ACID properties (Atomicity, Consistency, Isolation, Durability).
Key Student Learning Hurdles:
1. Lossless Join & Dependency Preservation: Proving whether a 3NF or BCNF decomposition preserves functional dependencies using attribute closure algorithms.
2. Concurrency Control: Serializability graphs, two-phase locking protocols (Strict 2PL), deadlock detection, and isolation anomalies (Dirty Read, Phantom Read).
3. Indexing & Storage: B+ Tree fan-out calculations, clustered vs non-clustered indexing for multi-attribute range queries.
Practical Remediation: Construct normalization dependency matrices on real-world schemas and run EXPLAIN ANALYZE on SQL queries to evaluate join performance.`,
      },
    ],
  },
  {
    documentId: "DOC-CSE-SOFTWARE-ENG",
    documentTitle: "Computer Science: Software Engineering & Agile Methodology Guide",
    sourceType: "CURRICULUM_GUIDE",
    department: "Computer Science & Engineering",
    subjectCode: "23CS503",
    description: "Curriculum overview for Software Engineering, Agile Methodologies, and Automated Testing (23CS503 / CS302 / 23CSE2003).",
    sections: [
      {
        heading: "Software Lifecycle Models & Agile Sprints (23CS503 / CS302 / 23CSE2003)",
        pageNumber: 1,
        content: `Course Code: 23CS503 / CS302 / 23CSE2003 — Software Engineering & Agile.
Fundamental Principles: Software Development Life Cycle (SDLC) models, Scrum sprint ceremonies, backlog grooming, user story sizing (Story Points, Planning Poker), continuous integration and continuous deployment (CI/CD) pipelines, and architectural design patterns (MVC, microservices).
Quality Assurance & Testing: Unit testing frameworks, code coverage metrics, boundary value analysis, integration testing, and test-driven development (TDD) workflows.
Remedial Action: Engage students in a miniature 2-week team sprint project utilizing Git branching strategies (feature branches, pull request reviews) and automated unit test assertions.`,
      },
    ],
  },
  {
    documentId: "DOC-CSE-NETWORKS",
    documentTitle: "Computer Science: Computer Networks & Communication Protocols",
    sourceType: "CURRICULUM_GUIDE",
    department: "Computer Science & Engineering",
    subjectCode: "CS301",
    description: "Curriculum study and remediation resource for Computer Networks (CS301 / 23CSE3009) and Network Security.",
    sections: [
      {
        heading: "Network Architecture & Layered Protocols (CS301 / 23CSE3009)",
        pageNumber: 1,
        content: `Course Code: CS301 / 23CSE3009 — Computer Networks.
Core Architecture: OSI 7-layer reference model, TCP/IP protocol suite, subnetting and CIDR address allocation, routing algorithms (Dijkstra Link-State OSPF, Bellman-Ford Distance Vector BGP), TCP flow and congestion control (Slow Start, Congestion Avoidance, Fast Retransmit), and application protocols (DNS, HTTP/2, TLS).
Common Diagnostic Gaps:
1. Subnet Calculations: Computing network addresses, broadcast boundaries, and valid host ranges from variable-length subnet masks (VLSM).
2. Congestion Window Tracing: Plotting TCP window progression across packet drops and timeouts.
3. Socket Programming: Managing client-server communication using TCP/UDP socket primitives in C or Python.`,
      },
    ],
  },

  // =========================================================================
  // 2. IT KNOWLEDGE RESOURCES
  // =========================================================================
  {
    documentId: "DOC-IT-FUNDAMENTALS",
    documentTitle: "Information Technology: IT Fundamentals, Data Structures & Networking Protocols",
    sourceType: "CURRICULUM_GUIDE",
    department: "Information Technology",
    subjectCode: "23IT1101R",
    description: "Curriculum and diagnostic reference for Information Technology Fundamentals (23IT1101R), Data Structures for IT (IT201), and Computer Communication Networks (23IT2111).",
    sections: [
      {
        heading: "IT Computing Fundamentals & Digital Systems (23IT1101R)",
        pageNumber: 1,
        content: `Course Code: 23IT1101R — Information Technology Fundamentals / Programming for Problem Solving.
Overview: Fundamental computing architecture, binary representations, digital logic circuits, operating environment setup, shell scripting automation, and procedural C/Python programming basics.
Key Competencies: Command-line fluency, automation of repetitive administrative tasks using Python/Bash scripts, and understanding client-server request cycles.
Study Strategy: Practice regular command-line drills, file permission configurations (chmod, chown), and text processing using grep, awk, and sed.`,
      },
      {
        heading: "Data Structures & Program Design for IT (IT201 / 23IT1103 / 23IT2100)",
        pageNumber: 2,
        content: `Course Code: IT201 / 23IT1103 / 23IT2100 — Data Structures and Program Design for IT.
Core Topics: Object-oriented data representations, linked lists, stacks, queues, hash maps, balanced search trees, and graph algorithms applied to network topology discovery.
Remedial Support: Focus on hands-on coding of practical IT workflows, such as implementing LRU cache eviction algorithms and building fast lookup directories using hash maps.`,
      },
      {
        heading: "Computer Communication Networks & Protocol Engineering for IT (23IT2111)",
        pageNumber: 3,
        content: `Course Code: 23IT2111 — Computer Communication Networks.
Learning Objectives: Analyze layered network architectures, IP addressing and subnetting, routing protocols, transport-layer reliability, and enterprise network troubleshooting.
Fundamental Concepts & Important Topics:
1. Layered Models & Framing: OSI and TCP/IP stack encapsulation, Ethernet MAC addressing, ARP resolution, VLAN trunking, and error-detection CRC checksums.
2. IPv4/IPv6 Subnetting & Routing: Classless Inter-Domain Routing (CIDR), Variable-Length Subnet Masking (VLSM), NAT/PAT translation, link-state OSPF vs distance-vector BGP routing tables.
3. Transport & Application Protocols: TCP 3-way handshake, sliding window flow control, congestion control, UDP datagrams, DNS hierarchy, HTTP/HTTPS, and socket programming.
Practical Examples: Designing a VLSM subnet plan for a 4-department enterprise campus network and inspecting TCP SYN-ACK-FIN packet captures.
Common Misconceptions: Including network and broadcast addresses in usable host counts (forgetting the 2^h - 2 rule), and confusing transport-layer port multiplexing with network-layer IP routing.
Suggested Revision Activities: Complete weekly CIDR/VLSM subnetting worksheets and trace client-server socket communication using packet inspection tools.`,
      },
    ],
  },
  {
    documentId: "DOC-IT-WEB-FULLSTACK",
    documentTitle: "Information Technology: Web Technologies, Full-Stack Development & Software Engineering",
    sourceType: "CURRICULUM_GUIDE",
    department: "Information Technology",
    subjectCode: "21BTIT502",
    description:
      "Curriculum study and diagnostic remediation guide for Modern Web Technologies & Full-Stack Development (21BTIT502 / 23IT3001) and Software & Database Engineering for IT (23IT2003 / 23IT3010).",
    sections: [
      {
        heading: "Modern Web Technologies & Full-Stack Application Development (21BTIT502 / 23IT3001)",
        pageNumber: 1,
        content: `Course Code: 21BTIT502 / 23IT3001 — Modern Web Technologies / Full Stack Development.
Learning Objectives: Design, build, and secure responsive client-server web applications using modern HTML5/CSS3/JavaScript frontends, component architectures, RESTful APIs, and persistent backend data layers.
Fundamental Concepts & Important Topics:
1. Frontend Engineering & DOM Architecture: Semantic HTML5, responsive CSS3 layouts (Flexbox, CSS Grid, media queries), JavaScript ES6+ asynchronous execution (event loop, Promises, async/await, Fetch API), and component-based UI state management (React props, state, hooks, controlled forms).
2. Backend Services & RESTful API Design: HTTP methods (GET, POST, PUT, PATCH, DELETE), idempotency, HTTP status codes (200, 201, 400, 401, 403, 404, 500), Node.js/Express middleware pipelines, request validation, and stateless session/JWT authentication.
3. Web Security & Performance: Cross-Origin Resource Sharing (CORS), input sanitization against XSS and SQL injection, CSRF protection, and client/server caching strategies.
Practical Examples: Building an authenticated CRUD REST API with input schema validation and connecting it to a responsive React data table with loading and error states.
Common Misconceptions: Mutating React component state directly instead of using state setters, forgetting to await asynchronous Promises before reading response payloads, and trusting client-side form validation without server-side sanitization.
Suggested Revision Activities: Build a small end-to-end full-stack module weekly—writing the REST endpoint, testing it with HTTP assertions, and binding it to a responsive frontend form.`,
      },
      {
        heading: "Software Engineering, Agile Delivery & Database Engineering for IT (23IT2003 / 23IT3010)",
        pageNumber: 2,
        content: `Course Code: 23IT2003 / 23IT3010 — Database Engineering & Software Engineering for IT.
Learning Objectives: Apply disciplined software lifecycle engineering, Agile Scrum workflows, automated testing, and normalized relational database modeling to enterprise IT systems.
Fundamental Concepts & Important Topics:
1. Software Engineering & Agile Delivery: Requirements engineering, user stories with acceptance criteria, Scrum sprint planning and retrospectives, Git branching workflows, continuous integration (CI/CD), and unit/integration testing using boundary-value analysis.
2. Relational Database Engineering: Entity-Relationship (ER) modeling, functional dependencies, schema normalization (1NF, 2NF, 3NF, BCNF), SQL complex joins and aggregations, B+ Tree indexing, and ACID transaction isolation levels.
Practical Examples: Normalizing a redundant e-commerce order table into 3NF/BCNF relations with foreign-key constraints, and writing unit tests for service-layer business rules.
Common Misconceptions: Over-indexing write-heavy tables without analyzing query execution plans, writing N+1 sequential database queries inside loops instead of SQL joins, and skipping negative test cases in unit test suites.
Suggested Revision Activities: Practice ER-to-relational schema conversions, verify 3NF lossless-join decompositions, and write automated unit tests for edge-case inputs.`,
      },
    ],
  },
  {
    documentId: "DOC-IT-SYSTEMS",
    documentTitle: "Information Technology: Cloud Infrastructure & Storage Management",
    sourceType: "CURRICULUM_GUIDE",
    department: "Information Technology",
    subjectCode: "IT301",
    description: "Technical reference for Cloud Infrastructure (IT301) and Information & Storage Management (IT302).",
    sections: [
      {
        heading: "Cloud Infrastructure, Virtualization & Distributed Systems (IT301)",
        pageNumber: 1,
        content: `Course Code: IT301 — Cloud Infrastructure & Virtualization.
Core Concepts: Hypervisors (Type 1 and Type 2), hardware virtualization, containerization (Docker, OCI container standards), orchestration (Kubernetes architecture: control plane, kubelet, pods), Infrastructure as Code (Terraform), and cloud service models (IaaS, PaaS, SaaS).
Remediation Focus: Resolve conceptual confusion between virtual machines and operating-system-level containers. Emphasize stateful vs stateless application deployment patterns and cloud elasticity metrics.`,
      },
      {
        heading: "Information and Storage Management (IT302)",
        pageNumber: 2,
        content: `Course Code: IT302 — Information and Storage Management.
Curriculum Overview: Storage architectures: Direct Attached Storage (DAS), Network Attached Storage (NAS), and Storage Area Networks (SAN). RAID levels (RAID 0, 1, 5, 6, 10) evaluating fault tolerance vs storage overhead. Data deduplication, snapshot mechanics, disaster recovery planning, and Recovery Time Objective (RTO) vs Recovery Point Objective (RPO) trade-offs.`,
      },
    ],
  },
  {
    documentId: "DOC-IT-SECURITY",
    documentTitle: "Information Technology: Cyber Security & Service Management",
    sourceType: "CURRICULUM_GUIDE",
    department: "Information Technology",
    subjectCode: "IT303",
    description: "Academic guide for Cyber Security (IT303) and IT Service Management / ITIL (IT304).",
    sections: [
      {
        heading: "Cyber Security Principles & Incident Management (IT303)",
        pageNumber: 1,
        content: `Course Code: IT303 — Cyber Security & Incident Management.
Core Pillars: Confidentiality, Integrity, Availability (CIA Triad), cryptographic algorithms (symmetric AES, asymmetric RSA, ECC), public key infrastructure (PKI), digital signatures, firewall architectures, intrusion detection systems (IDS/IPS), and security operations center (SOC) incident response protocols.
Diagnostic Inquiries: Verify student comprehension of certificate validation chains, handshake protocols in TLS 1.3, and vulnerability assessment methodologies (OWASP Top 10 web application vulnerabilities).`,
      },
      {
        heading: "IT Service Management & ITIL Frameworks (IT304)",
        pageNumber: 2,
        content: `Course Code: IT304 — IT Service Management & ITIL.
Overview: ITIL v4 service value system, incident management, problem management, change enablement, service level agreements (SLAs), and configuration management databases (CMDB).
Key Focus: Designing resilient IT service delivery pipelines that minimize service disruption during maintenance windows.`,
      },
    ],
  },

  // =========================================================================
  // 3. BBA KNOWLEDGE RESOURCES
  // =========================================================================
  {
    documentId: "DOC-BBA-MANAGEMENT",
    documentTitle: "Business Administration: Principles of Management & Leadership",
    sourceType: "CURRICULUM_GUIDE",
    department: "School of Management",
    subjectCode: "BBA101",
    description: "Curricular overview of Management Principles (BBA101), Organizational Behaviour (BBA202), and HR Dynamics (25MBHR2701).",
    sections: [
      {
        heading: "Principles of Management & Organizational Structure (BBA101)",
        pageNumber: 1,
        content: `Course Code: BBA101 — Principles of Management & Business Organization.
Fundamental Principles: Planning, organizing, staffing, directing, and controlling (POSDCORB framework). Classical management theories (Fayol's 14 principles of management, Taylor's scientific management), contingency approaches, and modern matrix organizational designs.
Application & Case Analysis: Students must evaluate real-world corporate restructuring case studies to analyze how span of control, delegation authority, and centralization impact operational agility.`,
      },
      {
        heading: "Organizational Behaviour & Leadership Dynamics (BBA202 / 25MBHR2701)",
        pageNumber: 2,
        content: `Course Code: BBA202 / 25MBHR2701 — Organizational Behaviour & Leadership.
Core Topics: Individual personality frameworks (Big Five, MBTI), motivation theories (Maslow's hierarchy, Herzberg's two-factor theory, Vroom's expectancy model), group dynamics, conflict resolution strategies (Thomas-Kilmann conflict model), and transformational vs transactional leadership styles.
Remedial Mentoring: Coach students on case study structuring: situational diagnosis, stakeholder identification, problem statement derivation, alternative evaluation, and action implementation.`,
      },
    ],
  },
  {
    documentId: "DOC-BBA-MARKETING-FINANCE",
    documentTitle: "Business Administration: Marketing Management & Financial Accounting",
    sourceType: "CURRICULUM_GUIDE",
    department: "School of Management",
    subjectCode: "BBA103",
    description: "Curriculum study and diagnostic resource for Financial Accounting (BBA103), Marketing Management (BBA201), and Digital Marketing (25MBDM2701).",
    sections: [
      {
        heading: "Financial Accounting & Corporate Reporting (BBA103)",
        pageNumber: 1,
        content: `Course Code: BBA103 — Financial Accounting & Reporting.
Fundamental Accounting Principles: Dual aspect concept, accrual accounting, revenue recognition, journal entries, ledger posting, trial balance reconciliation, and financial statement preparation (Balance Sheet, Profit & Loss Statement, Cash Flow Statement under indirect method).
Common Student Pitfalls:
1. Depreciation Accounting: Differentiating Straight-Line Method (SLM) from Written Down Value (WDV) and recording asset disposal entries.
2. Ratio Analysis: Interpreting liquidity (Current, Quick), solvency (Debt-to-Equity), and profitability ratios (ROA, ROE).
3. Cash Flow Adjustments: Non-cash expense add-backs and working capital adjustments.
Remedial Guidance: Conduct balance sheet balancing workshops with ledger-to-statement walkthroughs.`,
      },
      {
        heading: "Marketing Management & Digital Marketing Strategies (BBA201 / 25MBDM2701)",
        pageNumber: 2,
        content: `Course Code: BBA201 / 25MBDM2701 — Marketing Management & Digital Marketing.
Core Frameworks: Marketing Mix (4Ps: Product, Price, Place, Promotion), STP model (Segmentation, Targeting, Positioning), customer journey mapping, brand equity, digital marketing channels (Search Engine Optimization, Search Engine Marketing, Social Media Marketing), and marketing metrics (Customer Acquisition Cost CAC, Customer Lifetime Value CLV).
Case Study Methodology: Crafting compelling product launch marketing campaigns with target persona segmentation.`,
      },
    ],
  },
  {
    documentId: "DOC-BBA-ANALYTICS",
    documentTitle: "Business Administration: Business Analytics & Managerial Economics",
    sourceType: "CURRICULUM_GUIDE",
    department: "School of Management",
    subjectCode: "BBA102",
    description: "Academic guide for Managerial Economics (BBA102), Business Analytics (BBA203), and Financial Management (BBA301).",
    sections: [
      {
        heading: "Managerial Economics & Market Structures (BBA102)",
        pageNumber: 1,
        content: `Course Code: BBA102 — Business Economics & Microeconomics.
Core Concepts: Demand elasticity (price, income, cross-elasticity), consumer utility theory, cost functions (short-run vs long-run marginal and average costs), and market structure equilibrium (Perfect Competition, Monopoly, Monopolistic Competition, Oligopoly pricing strategies and game theory).
Remedial Strategy: Graph-based analysis drills focusing on profit maximization conditions (MR = MC) across diverse market structures.`,
      },
      {
        heading: "Business Analytics & Quantitative Techniques (BBA203 / BBA301)",
        pageNumber: 2,
        content: `Course Code: BBA203 / BBA301 — Business Analytics & Financial Management.
Quantitative Foundations: Descriptive statistics, hypothesis testing (t-tests, ANOVA, Chi-Square), regression modeling for sales forecasting, time value of money calculations (NPV, IRR, Payback Period), and capital budgeting decision models.
Remedial Practice: Real-world spreadsheet modeling of discounted cash flow (DCF) valuation and break-even sensitivity analysis.`,
      },
    ],
  },

  // =========================================================================
  // 4. GENERAL ACADEMIC KNOWLEDGE
  // =========================================================================
  {
    documentId: "DOC-ACADEMIC-PERFORMANCE",
    documentTitle: "Institutional Academic Performance & SGPA/CGPA Interpretation Guide",
    sourceType: "ASSESSMENT_GUIDE",
    department: "All Departments",
    description: "Authoritative academic performance evaluation, GPA calculation rules, and progression benchmarks.",
    sections: [
      {
        heading: "CGPA and SGPA Calculation Methodology & Academic Momentum",
        pageNumber: 1,
        content: `Academic Grading Foundations:
1. Semester Grade Point Average (SGPA): Measures academic performance in a specific semester. Calculated as:
   SGPA = Sum(Course Credits * Grade Points Earned) / Sum(Total Registered Credits in Semester)
2. Cumulative Grade Point Average (CGPA): Measures cumulative standing across all completed terms. Calculated as:
   CGPA = Sum(Total Quality Points across All Completed Semesters) / Sum(Total Registered Credits across All Completed Semesters)
Academic Trajectory & Momentum:
- Longitudinal analysis requires comparing sequential semester SGPAs. Single-semester registers represent a point-in-time snapshot and cannot substantiate a "declining historical trend" without multi-semester data.
- Benchmark Bands:
  * Distinction / First Class Exemplary: CGPA >= 7.50 with 0 active backlogs.
  * Satisfactory Benchmark: CGPA 6.00 to 7.49 with 0 backlogs.
  * Borderline Academic Watch: CGPA 5.00 to 5.99; vulnerable to credit deceleration.
  * Critical Academic Probation: CGPA < 5.00 or active backlogs >= 2; requires structured mentor intervention.`,
      },
      {
        heading: "Backlog Clearance, ATKT Guidelines & Credit Completion",
        pageNumber: 2,
        content: `Remedial Progression Framework:
- Backlog Definition: A course wherein a student received a non-passing grade ('FF' or 'F') requiring re-examination or course repetition.
- Credit Deficit: Carrying uncleared backlogs directly impairs total earned credits. While registered credits remain on record, earned credits exclude failed course credits.
- Progression Disclaimer: Course promotion, Allowed-To-Keep-Term (ATKT) status, and maximum backlog allowances are strictly governed by official university examination ordinances. Mentors must provide supportive study plans without guaranteeing promotion eligibility.`,
      },
      {
        heading: "Effective Study Scheduling & Examination Revision Techniques",
        pageNumber: 3,
        content: `Academic Remediation & Time Management:
1. Spaced Repetition & Active Recall: Students should replace passive re-reading with active practice testing and flashcard self-quizzing at expanding intervals (Day 1, Day 3, Day 7, Day 14).
2. Weekly Study Allocation: For each active backlog subject, allocate a dedicated 6-8 hours weekly outside regular classroom teaching sessions.
3. Pomodoro Technique for Cognitive Fatigue: Study in 25-minute focused blocks followed by 5-minute active breaks, especially when reviewing challenging analytical subjects.`,
      },
    ],
  },

  // =========================================================================
  // 5. ATTENDANCE KNOWLEDGE & RECOVERY MATHEMATICS
  // =========================================================================
  {
    documentId: "DOC-ATTENDANCE-REGULATION",
    documentTitle: "Institutional Attendance Regulations & Mathematical Recovery Formulations",
    sourceType: "REGULATION_REFERENCE",
    department: "All Departments",
    description: "Institutional attendance policy, statutory thresholds, debarment warnings, and deterministic recovery calculator.",
    sections: [
      {
        heading: "Institutional Attendance Policy Thresholds & Debarment Rules",
        pageNumber: 1,
        content: `Institutional Attendance Thresholds:
- Standard Minimum Requirement: 75.0% aggregate classroom attendance across all conducted lectures and laboratory sessions.
- Statutory Critical Deficit Alert: Attendance falling below 60.0% represents a severe statutory deficit.
- Institutional Debarment Warning: Students with final semester attendance below 75.0% are subject to debarment ('NS' Non-Submission / Debarred grade) from appearing in the End-Semester Examination (ESE), unless formal medical or co-curricular condonation is granted by the competent university authority.
- Condonation Window: In exceptional documented circumstances (medical emergencies, authorized university sports/cultural representation), attendance between 65.0% and 74.9% may be reviewed for condonation under institutional guidelines. Below 65.0%, condonation is rarely granted.`,
      },
      {
        heading: "Mathematical Attendance Recovery Formula & Feasibility Calculation",
        pageNumber: 2,
        content: `Mathematical Attendance Recovery Calculator:
To determine the exact number of future consecutive lectures a student must attend to elevate their attendance to target percentage p (where p = 0.75 for 75% target):
Let:
  A = Total lectures attended to date
  T = Total lectures conducted to date
  x = Additional future consecutive lectures attended
  p = Target attendance ratio (0.75 for 75%)

Equation:
  (A + x) / (T + x) >= p
  A + x >= p * T + p * x
  x * (1 - p) >= p * T - A
  x >= (p * T - A) / (1 - p)

Deterministic Formula:
  x = max(0, ceil((p * T - A) / (1 - p)))

For standard 75% attendance (p = 0.75):
  x = max(0, ceil((0.75 * T - A) / 0.25))

Feasibility Evaluation:
- If current attendance >= 75%, x = 0 (Target already satisfied; safe buffer available).
- If x > 0: Compare x against remaining scheduled teaching sessions R in the semester.
  * Achievable: When x <= R, attendance recovery is mathematically feasible through disciplined consecutive attendance.
  * Mathematically Unreachable: When x > R, the student cannot reach 75% even with 100% attendance in all remaining sessions. Faculty mentor must immediately initiate condonation documentation or academic counseling.`,
      },
      {
        heading: "Chronic Absenteeism Intervention Strategies for Faculty Mentors",
        pageNumber: 3,
        content: `Chronic Absenteeism Remediation Protocol:
1. Early Flagging: Trigger alert when student attendance drops below 80% (Watch status) before it reaches the 75% critical cutoff.
2. Weekly Verification: Mentor reviews bi-weekly attendance rosters with the student to verify that attendance logging discrepancies are promptly corrected with subject instructors.
3. Parental Communication: When attendance drops below 60%, formal institutional notification is dispatched to parents/guardians detailing the debarment risk and required consecutive lectures to recover.`,
      },
    ],
  },

  // =========================================================================
  // 6. COURSEWORK & INTERNAL ASSESSMENT KNOWLEDGE
  // =========================================================================
  {
    documentId: "DOC-COURSEWORK-CIE",
    documentTitle: "Continuous Internal Evaluation (CIE) & Coursework Assessment Guide",
    sourceType: "ASSESSMENT_GUIDE",
    department: "All Departments",
    description: "Structure of Continuous Internal Evaluation, practical assessments, and missing coursework recovery.",
    sections: [
      {
        heading: "Continuous Internal Evaluation (CIE) Structure vs End-Semester Assessment",
        pageNumber: 1,
        content: `Evaluation Architecture:
Under the CBCS grading framework, student academic performance comprises two complementary evaluation streams:
1. Continuous Internal Evaluation (CIE): Includes midterm examinations, periodic quizzes, laboratory continuous assessments, and technical assignments.
2. End-Semester Examination (ESE): Comprehensive written theory and practical vivas at semester culmination.
Assessment Balance:
- High CIE scores provide a vital buffer against end-semester examination volatility.
- Missing assignments or low internal marks significantly elevate risk of failing the course, as minimum aggregate passing marks require combined CIE and ESE success.`,
      },
      {
        heading: "Missing Assignment Recovery & Practical Laboratory Remediation",
        pageNumber: 2,
        content: `Coursework Remediation Strategy:
- Assignment Submission Planning: Students with assignment submission rates below 80% should agree with faculty on a structured recovery submission calendar (submitting 1 pending assignment every 4 business days).
- Laboratory Assessment Recovery: Practical components require physical demonstration and code verification. Students with incomplete lab journals must complete makeup lab slots approved by the laboratory course in-charge.
- Faculty Feedback Integration: Mentors should review evaluator feedback on prior failed submissions to pinpoint specific conceptual or structural errors.`,
      },
    ],
  },

  // =========================================================================
  // 7. MENTORING & INTERVENTION FRAMEWORK
  // =========================================================================
  {
    documentId: "DOC-MENTORING-FRAMEWORK",
    documentTitle: "Academic Mentoring Framework & Four-Week Remedial Intervention Planning",
    sourceType: "SUPPORT_GUIDE",
    department: "All Departments",
    description: "Multi-role academic mentoring protocols, 4-week structured improvement roadmaps, and escalation criteria.",
    sections: [
      {
        heading: "Structured Four-Week Academic Improvement Plan Architecture",
        pageNumber: 1,
        content: `Four-Week Remedial Intervention Roadmap:
Week 1 — Academic Stabilization & Diagnostic Assessment:
- Objective: Establish accurate baseline, review transcript records, identify root causes of deficits, and agree on personalized targets.
- Responsible Parties: Faculty Mentor (lead), Student (active participant).
- Milestones: 1-on-1 counseling session completed; personalized study schedule signed; syllabus copies distributed.
Week 2 — Attendance Stabilization & Coursework Clearance:
- Objective: Achieve 100% attendance in current week lectures; submit first batch of overdue assignments.
- Responsible Parties: Course Instructor, Student, Faculty Mentor.
- Milestones: Zero unexcused lecture absences; 2 pending assignments cleared; lab journal updated.
Week 3 — Conceptual Remediation & Tutorial Problem Sets:
- Objective: Clear prerequisite conceptual hurdles; complete targeted diagnostic problem sets for backlog subjects.
- Responsible Parties: Subject Specialist / Course Instructor, Student.
- Milestones: 3 diagnostic problem sets evaluated by instructor; score >= 65% on mock quiz.
Week 4 — Progress Review, Reassessment & Milestone Verification:
- Objective: Comprehensive progress review against initial goals; evaluate readiness for re-examinations.
- Responsible Parties: Faculty Mentor, Department Head (HOD) for escalation review.
- Milestones: Formative reassessment completed; mentor logs intervention progress report in institutional system.`,
      },
      {
        heading: "Faculty Mentor 1-on-1 Guidance & Diagnostic Inquiry Formulation",
        pageNumber: 2,
        content: `Mentoring Communication & Inquiry Framework:
- Empathetic Diagnostic Approach: Avoid accusatory questioning. Use open-ended diagnostic inquiries such as:
  * "Which specific modules in [Subject] felt most challenging during internal exams?"
  * "How are you balancing daily commute and study hours?"
  * "What non-academic obstacles (sleep, health, peer distractions) are interfering with your focus?"
- Escalation Protocol:
  * Low Risk: Standard bi-weekly mentor check-ins.
  * Moderate Risk: Weekly 1-on-1 meetings and bi-weekly coursework verification.
  * Critical Risk (Active Backlogs >= 3 or Attendance < 60%): Immediate referral to Department Head (HOD) and scheduled parent-mentor consultation.`,
      },
    ],
  },

  // =========================================================================
  // 8. LMS & DIGITAL LEARNING
  // =========================================================================
  {
    documentId: "DOC-LMS-DIGITAL-LEARNING",
    documentTitle: "Learning Management System (LMS) Utilization & Digital Study Strategy",
    sourceType: "SUPPORT_GUIDE",
    department: "All Departments",
    description: "Online learning portal engagement, weekly digital study hours, and digital resource utilization.",
    sections: [
      {
        heading: "LMS Engagement Habits & Weekly Digital Learning Allocation",
        pageNumber: 1,
        content: `Digital Learning Portal Best Practices:
1. Recommended Portal Engagement: Active students typically spend 4.0 to 6.0 hours weekly reviewing course materials, recorded lecture modules, digital lab manuals, and supplementary problem sets on the institutional LMS.
2. Low LMS Engagement Alert: Portal activity under 2.0 hours per week often correlates with falling behind in lecture preparation and unsubmitted digital quizzes.
3. Telemetry Transparency Disclosure: When institutional LMS activity tracking is unrecorded or not connected to the database, faculty must explicitly disclose that telemetry is unrecorded rather than assuming zero student effort.`,
      },
      {
        heading: "Digital Resource Integration for Self-Paced Backlog Remediation",
        pageNumber: 2,
        content: `Self-Paced Digital Learning:
- Curated Video Modules: Instructors should provide curated 15-minute video explainers on LMS for high-difficulty topics (e.g. dynamic programming, page replacement, SQL normal forms).
- Interactive Quizzes: Self-assessment quizzes with instant feedback allow students to test prerequisite readiness before attempting graded assignments.
- Discussion Forums: Encourage asynchronous peer learning forums monitored weekly by teaching assistants.`,
      },
    ],
  },
];

export const ACADEMIC_KNOWLEDGE_DOCUMENTS: KnowledgeDocument[] = RAW_DOCUMENTS.map(buildDocument);
