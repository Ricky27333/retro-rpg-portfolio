"""Idempotent resume seed data for Konduri Sumiyonu's RPG Portfolio."""

from __future__ import annotations

import json
from app.database import get_connection


PROFILE_DATA = {
    "id": 1,
    "name": "Konduri Sumiyonu",
    "title": "ECE Undergrad • AIoT, Embedded Systems & Python Full-Stack",
    "email": "25495a0420@qiscet.edu.in",
    "phone": "8008370274",
    "summary": (
        "ECE student at QIS College of Engineering and Technology, graduating in 2028, "
        "with hands-on experience in fiber-optic networking, embedded systems, web development, "
        "and IoT applications. Completed internships as a Splicer/Technician at Pioneer Online "
        "and in Web Development, gaining practical technical experience. Developed projects in "
        "AIoT-Based Smart Vertical Farming, Indoor Air Quality Monitoring, and Arduino-Based Radar "
        "Detection, demonstrating skills in hardware interfacing, sensor integration, and automation. "
        "Skilled in C, Python, Embedded C, HTML, CSS, and MySQL, with knowledge of Machine Learning "
        "and Image Processing."
    ),
    "bytexl_score": 6440,
    "bytexl_rank": "Rank 7 in QIS",
    "github_url": "https://github.com/Ricky27333",
    "linkedin_url": "https://www.linkedin.com/in/sumiyon-konduri",
    "bytexl_url": "https://app.bytexl.ai/@kondurisumiyonu",
}

PROJECTS_DATA = [
    {
        "slug": "aiot-vertical-farming",
        "title": "AIoT Vertical Farming (AgriNeX)",
        "category": "AIoT / Full-Stack",
        "period": "Feb 2026 – Sep 2026",
        "tech_stack": ["MERN Stack", "AI", "IoT", "Machine Learning", "Image Processing", "Embedded"],
        "live_url": "https://agrinex.vercel.app/",
        "summary": (
            "An AIoT-driven smart vertical farming system integrating AI, IoT, and machine learning "
            "for intelligent crop monitoring and automated resource management."
        ),
        "highlights": [
            "Structured a multi-soil arrangement on a single vertical pole to support space-efficient cultivation and automated crop/resource monitoring.",
            "Designed an AIoT-driven smart vertical farming concept integrating AI, IoT, and machine learning for intelligent crop monitoring and automated resource management.",
        ],
        "zone_id": "agrinex_tower",
        "sort_order": 1,
    },
    {
        "slug": "indoor-air-quality-monitoring",
        "title": "Indoor Air Quality Monitoring",
        "category": "IoT & Sensor Systems",
        "period": "Hardware / IoT Project",
        "tech_stack": ["IoT", "Sensors", "Embedded C", "Hardware Interfacing"],
        "live_url": "",
        "summary": (
            "Sensor-integrated IoT monitoring system built to measure indoor air quality parameters "
            "and support automated environmental tracking."
        ),
        "highlights": [
            "Engineered hardware interfacing and sensor integration for real-time indoor air quality monitoring.",
            "Automated sensor polling and threshold reporting for environmental safety.",
        ],
        "zone_id": "iot_lab",
        "sort_order": 2,
    },
    {
        "slug": "arduino-radar-detection",
        "title": "Arduino-Based Radar Detection",
        "category": "Embedded & Automation",
        "period": "Embedded Project",
        "tech_stack": ["Arduino", "Embedded C", "Hardware Interfacing", "Automation"],
        "live_url": "",
        "summary": (
            "Automated short-range radar detection build combining Arduino microcontroller control, "
            "sensor sweeping, and hardware interfacing."
        ),
        "highlights": [
            "Built hardware interfacing and servo-swept sensor automation for obstacle and target detection.",
            "Demonstrated real-time distance/angle feedback in an embedded setup.",
        ],
        "zone_id": "radar_station",
        "sort_order": 3,
    },
    {
        "slug": "freelance-cafe-website",
        "title": "Freelance Cafe Website",
        "category": "Web Development",
        "period": "Freelance Project",
        "tech_stack": ["HTML", "CSS", "Web Development"],
        "live_url": "",
        "summary": (
            "Responsive website crafted for a cafe client, translating business needs into a clean, "
            "welcoming web experience."
        ),
        "highlights": [
            "Built and delivered a custom cafe website as a freelance web development engagement.",
            "Applied responsive HTML/CSS layout and clean navigation structure.",
        ],
        "zone_id": "freelance_cafe",
        "sort_order": 4,
    },
]

SKILLS_DATA = [
    {
        "name": "Python",
        "category": "Core Languages",
        "rarity": "Legendary",
        "verified_on": "Verified on byteXL",
        "description": "Primary backend & AI scripting language; verified on byteXL (Score 6440, Rank 7 in QIS).",
        "icon_key": "snake",
        "level": 92,
        "sort_order": 1,
    },
    {
        "name": "C & C++",
        "category": "Core Languages",
        "rarity": "Epic",
        "verified_on": "Verified on byteXL",
        "description": "Systems programming, algorithmic problem solving, and foundational compute; verified on byteXL.",
        "icon_key": "sword",
        "level": 88,
        "sort_order": 2,
    },
    {
        "name": "Embedded C & Arduino",
        "category": "Hardware & IoT",
        "rarity": "Epic",
        "verified_on": "Project Proven",
        "description": "Hardware interfacing, sensor integration, radar sweeps, and vertical farming controllers.",
        "icon_key": "chip",
        "level": 86,
        "sort_order": 3,
    },
    {
        "name": "DBMS & MySQL",
        "category": "Data & Backend",
        "rarity": "Rare",
        "verified_on": "Verified on byteXL",
        "description": "Relational database modeling, SQL queries, and schema design verified on byteXL.",
        "icon_key": "chest",
        "level": 84,
        "sort_order": 4,
    },
    {
        "name": "Machine Learning & Image Processing",
        "category": "AI & Signal",
        "rarity": "Epic",
        "verified_on": "AICTE EduSkills / Projects",
        "description": "Applied ML and image processing for crop health monitoring in AIoT Vertical Farming.",
        "icon_key": "crystal",
        "level": 82,
        "sort_order": 5,
    },
    {
        "name": "HTML, CSS & MERN Stack",
        "category": "Web & Full-Stack",
        "rarity": "Rare",
        "verified_on": "Internship & Projects",
        "description": "Frontend styling, freelance web delivery, and full-stack dashboard integration.",
        "icon_key": "scroll",
        "level": 85,
        "sort_order": 6,
    },
    {
        "name": "Fiber-Optic Networking",
        "category": "Hardware & IoT",
        "rarity": "Rare",
        "verified_on": "Pioneer Online",
        "description": "Practical splicing, technician field diagnostics, and optical network maintenance.",
        "icon_key": "fiber",
        "level": 85,
        "sort_order": 7,
    },
    {
        "name": "Aptitude & Problem Solving",
        "category": "Core Stats",
        "rarity": "Rare",
        "verified_on": "Verified on byteXL",
        "description": "Quantitative and logical reasoning verified on byteXL.",
        "icon_key": "compass",
        "level": 87,
        "sort_order": 8,
    },
]

QUESTS_DATA = [
    {
        "title": "Splicer / Technician",
        "organization": "Pioneer Online",
        "quest_type": "Experience",
        "period": "Jun 2024 – Nov 2024",
        "location": "Secunderabad, Telangana",
        "description": (
            "Completed field internship in fiber-optic networking, gaining hands-on technical "
            "experience in splicing, link testing, and physical network operations."
        ),
        "rewards": ["+400 XP", "Fiber-Optic Mastery", "Field Hardware Badge"],
        "sort_order": 1,
    },
    {
        "title": "Web Development Internship",
        "organization": "Web Development & Freelance",
        "quest_type": "Experience",
        "period": "Internship & Freelance",
        "location": "India",
        "description": (
            "Completed practical Web Development internship and delivered a Freelance Cafe Website "
            "using HTML, CSS, and modern web layouts."
        ),
        "rewards": ["+350 XP", "Web Crafter Emblem", "Client Delivery"],
        "sort_order": 2,
    },
    {
        "title": "B.Tech — Electronics & Communication Engineering",
        "organization": "QIS College of Engineering and Technology",
        "quest_type": "Education",
        "period": "Jul 2025 – Jun 2028",
        "location": "Ongole, Andhra Pradesh",
        "description": (
            "Pursuing B.Tech in ECE (CGPA: 7.1). Ranked #7 in QIS on byteXL with a score of 6440."
        ),
        "rewards": ["GPA 7.1", "byteXL Rank #7 in QIS", "Score 6440"],
        "sort_order": 3,
    },
    {
        "title": "Diploma — Electronics & Communication Engineering",
        "organization": "Amrita Sai Institute of Science and Technology",
        "quest_type": "Education",
        "period": "Jul 2022 – Apr 2025",
        "location": "Bathinapadu, Andhra Pradesh",
        "description": (
            "Completed ECE Diploma with a grade of 8, building strong foundations in electronics, "
            "embedded systems, and communication hardware."
        ),
        "rewards": ["Grade: 8", "ECE Foundation Crest"],
        "sort_order": 4,
    },
    {
        "title": "AI-ML Virtual Internship",
        "organization": "AICTE EduSkills (India Edu Program & Google for Developers)",
        "quest_type": "Certification",
        "period": "Jun 2026",
        "location": "Virtual",
        "description": (
            "Completed the AI-ML Virtual Internship supported by India Edu Program & Google for Developers."
        ),
        "rewards": ["AI-ML Guild Seal", "+250 XP"],
        "sort_order": 5,
    },
    {
        "title": "BioMedical Signal Processing",
        "organization": "byteXL & IETE",
        "quest_type": "Certification",
        "period": "Apr 2026",
        "location": "Certification",
        "description": (
            "Completed course in BioMedical Signal Processing organized by byteXL in association with "
            "The Institution of Electronics and Telecommunication Engineers."
        ),
        "rewards": ["Signal Processing Scroll", "+200 XP"],
        "sort_order": 6,
    },
]

ACHIEVEMENTS_DATA = [
    {
        "title": "1st Prize — UDGHOSH",
        "event_name": "UDGHOSH, Chalapathi University",
        "rank_label": "1ST PLACE",
        "icon_key": "gold_trophy",
        "sort_order": 1,
    },
    {
        "title": "1st Prize — VESHANA",
        "event_name": "VESHANA, Sasi Institute",
        "rank_label": "1ST PLACE",
        "icon_key": "gold_trophy",
        "sort_order": 2,
    },
    {
        "title": "1st Prize — RISE FUSION 2026",
        "event_name": "RISE FUSION 2026, RISE Prakasam",
        "rank_label": "1ST PLACE",
        "icon_key": "gold_trophy",
        "sort_order": 3,
    },
    {
        "title": "3rd Prize — QIS Project Theme Expo",
        "event_name": "QIS Project Theme Expo",
        "rank_label": "3RD PLACE",
        "icon_key": "bronze_trophy",
        "sort_order": 4,
    },
]

QUIZ_QUESTIONS_DATA = [
    {
        "topic": "Python",
        "question": (
            "byteXL Python Challenge: What does len({x % 3 for x in range(7)}) evaluate to?"
        ),
        "options": ["3", "7", "2", "4"],
        "correct_index": 0,
        "explanation": (
            "A set comprehension deduplicates values: x % 3 for x in 0..6 produces {0, 1, 2}, "
            "so its length is 3."
        ),
        "sort_order": 1,
    },
    {
        "topic": "C / Embedded",
        "question": (
            "byteXL Embedded C Challenge: Why is the `volatile` keyword used for a hardware "
            "register or an ISR-shared flag?"
        ),
        "options": [
            "To store the variable permanently in flash/EEPROM memory",
            "To prevent the compiler from caching or optimizing away reads and writes",
            "To restrict variable visibility to a single function scope",
            "To automatically enable hardware timer interrupts on the pin",
        ],
        "correct_index": 1,
        "explanation": (
            "`volatile` informs the compiler that the value can change asynchronously via "
            "hardware peripherals or interrupts, forcing every read and write to hit memory."
        ),
        "sort_order": 2,
    },
    {
        "topic": "DBMS / SQL",
        "question": (
            "byteXL DBMS / SQL Challenge: Which SQL clause filters grouped aggregate results "
            "after GROUP BY has been applied?"
        ),
        "options": ["WHERE", "ORDER BY", "HAVING", "DISTINCT"],
        "correct_index": 2,
        "explanation": (
            "WHERE filters individual rows before grouping, whereas HAVING filters groups "
            "formed by GROUP BY using aggregate conditions such as COUNT or AVG."
        ),
        "sort_order": 3,
    },
]


def seed_database() -> None:
    """Populate initial resume data if tables are empty."""
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO profile (
                id, name, title, email, phone, summary,
                bytexl_score, bytexl_rank, github_url, linkedin_url, bytexl_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                title=excluded.title,
                email=excluded.email,
                phone=excluded.phone,
                summary=excluded.summary,
                bytexl_score=excluded.bytexl_score,
                bytexl_rank=excluded.bytexl_rank,
                github_url=excluded.github_url,
                linkedin_url=excluded.linkedin_url,
                bytexl_url=excluded.bytexl_url
            """,
            (
                PROFILE_DATA["id"],
                PROFILE_DATA["name"],
                PROFILE_DATA["title"],
                PROFILE_DATA["email"],
                PROFILE_DATA["phone"],
                PROFILE_DATA["summary"],
                PROFILE_DATA["bytexl_score"],
                PROFILE_DATA["bytexl_rank"],
                PROFILE_DATA["github_url"],
                PROFILE_DATA["linkedin_url"],
                PROFILE_DATA["bytexl_url"],
            ),
        )

        if conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO projects (
                    slug, title, category, period, tech_stack_json,
                    live_url, summary, highlights_json, zone_id, sort_order
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        p["slug"],
                        p["title"],
                        p["category"],
                        p["period"],
                        json.dumps(p["tech_stack"]),
                        p["live_url"],
                        p["summary"],
                        json.dumps(p["highlights"]),
                        p["zone_id"],
                        p["sort_order"],
                    )
                    for p in PROJECTS_DATA
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM skills").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO skills (
                    name, category, rarity, verified_on, description,
                    icon_key, level, sort_order
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        s["name"],
                        s["category"],
                        s["rarity"],
                        s["verified_on"],
                        s["description"],
                        s["icon_key"],
                        s["level"],
                        s["sort_order"],
                    )
                    for s in SKILLS_DATA
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM quests").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO quests (
                    title, organization, quest_type, period, location,
                    description, rewards_json, sort_order
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        q["title"],
                        q["organization"],
                        q["quest_type"],
                        q["period"],
                        q["location"],
                        q["description"],
                        json.dumps(q["rewards"]),
                        q["sort_order"],
                    )
                    for q in QUESTS_DATA
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM achievements").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO achievements (
                    title, event_name, rank_label, icon_key, sort_order
                ) VALUES (?, ?, ?, ?, ?)
                """,
                [
                    (
                        a["title"],
                        a["event_name"],
                        a["rank_label"],
                        a["icon_key"],
                        a["sort_order"],
                    )
                    for a in ACHIEVEMENTS_DATA
                ],
            )

        if conn.execute("SELECT COUNT(*) FROM quiz_questions").fetchone()[0] == 0:
            conn.executemany(
                """
                INSERT INTO quiz_questions (
                    topic, question, options_json, correct_index, explanation, sort_order
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        q["topic"],
                        q["question"],
                        json.dumps(q["options"]),
                        q["correct_index"],
                        q["explanation"],
                        q["sort_order"],
                    )
                    for q in QUIZ_QUESTIONS_DATA
                ],
            )
