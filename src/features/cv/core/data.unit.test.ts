import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cvData,
  parseDate,
  calculateDuration,
  formatDuration,
  calculateTotalDuration,
  getTopSkillsLastFiveYears,
} from "./data";
import type { CVEntry } from "./data";

// Named values that the checks below compare against.
const YEAR_2020 = 2020;
const NUMBER_6 = 6;
const YEAR_2022 = 2022;
const NUMBER_8 = 8;
const NUMBER_60 = 60;
const NUMBER_10 = 10;
const NUMBER_31 = 31;
const NUMBER_11 = 11;
const NUMBER_5 = 5;
const YEAR_2019 = 2019;
const NUMBER_2 = 2;
const YEAR_2018 = 2018;
const YEAR_2017 = 2017;
const NUMBER_9 = 9;
const NUMBER_26 = 26;
const YEAR_2021 = 2021;
const NUMBER_7 = 7;
const NUMBER_14 = 14;
const NUMBER_18 = 18;
const NUMBER_30 = 30;
const NUMBER_3 = 3;
const NUMBER_12 = 12;
const NUMBER_24 = 24;
const NUMBER_15 = 15;
const NUMBER_28 = 28;
const YEAR_2026 = 2026;

// Every test runs against one fixed clock, so the "Present" end dates the module reads are deterministic.
const FIXED_NOW = new Date(YEAR_2026, NUMBER_10, NUMBER_28, NUMBER_12);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(FIXED_NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("data.ts functions", () => {
  describe("parseDate", () => {
    it("should correctly parse a date string", () => {
      const result = parseDate("January 2020");
      expect(result).toEqual(new Date(YEAR_2020, 0));
    });

    it("should throw an error for invalid month", () => {
      expect(() => parseDate("InvalidMonth 2020")).toThrow("Invalid month: InvalidMonth");
    });
  });

  describe("calculateDuration", () => {
    it("should calculate duration correctly", () => {
      const result = calculateDuration("January 2020 - December 2020");
      expect(result).toBe(NUMBER_12);
    });

    it('should handle "Present" as end date', () => {
      const result = calculateDuration("January 2020 - Present");
      expect(result).toBeGreaterThan(NUMBER_12);
    });
  });

  describe("formatDuration", () => {
    it("should format duration correctly for years and months", () => {
      expect(formatDuration(NUMBER_15)).toBe("1 year 3 months");
    });

    it("should format duration correctly for only years", () => {
      expect(formatDuration(NUMBER_24)).toBe("2 years");
    });

    it("should format duration correctly for only months", () => {
      expect(formatDuration(NUMBER_5)).toBe("5 months");
    });
  });

  describe("calculateTotalDuration", () => {
    it("should calculate total duration correctly for the entire work experience, ignoring overlaps and counting partial months", () => {
      const periods = [
        { start: new Date(YEAR_2017, NUMBER_9, 1).getTime(), end: new Date(FIXED_NOW).getTime() }, // October 2017 to present
      ];
      const result = calculateTotalDuration(periods);
      const currentDate = new Date(FIXED_NOW);
      const expectedMonths =
        (currentDate.getFullYear() - YEAR_2017) * NUMBER_12 + (currentDate.getMonth() - NUMBER_9) + 1; // +1 to include both start and end months
      expect(result).toBe(expectedMonths);
    });

    it("should count October 2017 - December 2017 as 3 months (Junior Frontend Engineer)", () => {
      const periods = [
        { start: new Date(YEAR_2017, NUMBER_9, 1).getTime(), end: new Date(YEAR_2017, NUMBER_11, NUMBER_31).getTime() }, // October 1, 2017 to December 31, 2017
      ];
      const result = calculateTotalDuration(periods);
      expect(result).toBe(NUMBER_3);
    });

    it("should handle overlapping periods correctly", () => {
      const periods = [
        { start: new Date(YEAR_2020, 0, 1).getTime(), end: new Date(YEAR_2020, NUMBER_11, NUMBER_31).getTime() }, // Jan 2020 to Dec 2020
        { start: new Date(YEAR_2020, NUMBER_6, 1).getTime(), end: new Date(YEAR_2021, NUMBER_5, NUMBER_30).getTime() }, // Jul 2020 to Jun 2021
      ];
      const result = calculateTotalDuration(periods);
      // Jan 2020 to Jun 2021 inclusive. The overlapping Jul-Dec 2020 counts once.
      expect(result).toBe(NUMBER_18);
    });

    it("should count a shared handover month once when one role starts as another ends", () => {
      // Regression: roles handing over inside one calendar month used to have
      // that month counted twice, inflating the career total by a month per
      // handover.
      const periods = [
        { start: new Date(YEAR_2021, NUMBER_10, 1).getTime(), end: new Date(YEAR_2022, NUMBER_6, 1).getTime() }, // Nov 2021 to Jul 2022
        { start: new Date(YEAR_2022, NUMBER_6, 1).getTime(), end: new Date(YEAR_2022, NUMBER_11, 1).getTime() }, // Jul 2022 to Dec 2022
      ];
      const result = calculateTotalDuration(periods);
      expect(result).toBe(NUMBER_14); // Nov 2021 to Dec 2022 inclusive, not 15
    });

    it("should absorb a period fully nested inside another", () => {
      const periods = [
        { start: new Date(YEAR_2019, NUMBER_8, 1).getTime(), end: new Date(YEAR_2021, NUMBER_9, 1).getTime() }, // Sep 2019 to Oct 2021
        { start: new Date(YEAR_2021, NUMBER_7, 1).getTime(), end: new Date(YEAR_2021, NUMBER_9, 1).getTime() }, // Aug 2021 to Oct 2021
      ];
      const result = calculateTotalDuration(periods);
      expect(result).toBe(NUMBER_26); // Sep 2019 to Oct 2021 inclusive
    });

    it("should join back-to-back periods without inventing a gap", () => {
      const periods = [
        { start: new Date(YEAR_2017, NUMBER_9, 1).getTime(), end: new Date(YEAR_2017, NUMBER_11, 1).getTime() }, // Oct 2017 to Dec 2017
        { start: new Date(YEAR_2018, 0, 1).getTime(), end: new Date(YEAR_2018, NUMBER_2, 1).getTime() }, // Jan 2018 to Mar 2018
      ];
      const result = calculateTotalDuration(periods);
      expect(result).toBe(NUMBER_6); // Oct 2017 to Mar 2018 inclusive
    });

    it("should exclude months in a genuine gap between periods", () => {
      const periods = [
        { start: new Date(YEAR_2018, 0, 1).getTime(), end: new Date(YEAR_2018, NUMBER_2, 1).getTime() }, // Jan 2018 to Mar 2018 (3)
        { start: new Date(YEAR_2019, 0, 1).getTime(), end: new Date(YEAR_2019, 1, 1).getTime() }, // Jan 2019 to Feb 2019 (2)
      ];
      const result = calculateTotalDuration(periods);
      expect(result).toBe(NUMBER_5); // The 9-month gap is not counted
    });

    it("should not mutate the caller's periods array", () => {
      const periods = [
        { start: new Date(YEAR_2022, 0, 1).getTime(), end: new Date(YEAR_2022, NUMBER_5, 1).getTime() },
        { start: new Date(YEAR_2020, 0, 1).getTime(), end: new Date(YEAR_2020, NUMBER_5, 1).getTime() },
      ];
      const original = [...periods];
      calculateTotalDuration(periods);
      expect(periods).toEqual(original);
    });

    it("should return 0 for empty periods", () => {
      expect(calculateTotalDuration([])).toBe(0);
    });

    it("should count July 2022 - December 2022 as 6 months", () => {
      const periods = [
        { start: new Date(YEAR_2022, NUMBER_6, 1).getTime(), end: new Date(YEAR_2022, NUMBER_11, NUMBER_31).getTime() }, // July 1, 2022 to December 31, 2022
      ];
      const result = calculateTotalDuration(periods);
      expect(result).toBe(NUMBER_6);
    });
  });

  describe("getTopSkillsLastFiveYears", () => {
    it("should return top skills from the last five years", () => {
      const mockData: CVEntry[] = [
        {
          title: "Frontend Engineer",
          organization: "PT. Ruangguru Indonesia",
          period: "January 2020 - Present",
          details: [],
          skills: ["JavaScript", "React", "Node.js"],
          type: "work",
          employmentType: "Full-time",
          location: "Jakarta, Indonesia",
          locationType: "Remote",
          programmingLanguages: ["JavaScript", "TypeScript", "ReasonML", "SQL", "HTML", "CSS"],
          frameworks: ["React.js", "React Native", "ReasonReact"],
        },
        {
          title: "Frontend Engineer",
          organization: "PT. Ruangguru Indonesia",
          period: "January 2018 - December 2019",
          details: [],
          skills: ["Python", "Django", "JavaScript"],
          type: "work",
          employmentType: "Full-time",
          location: "Jakarta, Indonesia",
          locationType: "On-site",
          programmingLanguages: ["JavaScript", "Python", "TypeScript"],
          frameworks: ["React.js", "React Native", "ReasonReact"],
        },
      ];

      const result = getTopSkillsLastFiveYears(mockData);
      expect(result.length).toBeLessThanOrEqual(NUMBER_10);
      expect(result.at(0)?.name).toBe("JavaScript");
    });

    it("should omit skills whose most recent role ended outside the five-year window", () => {
      const mockData: CVEntry[] = [
        {
          title: "Current Role",
          organization: "Now Corp",
          period: "January 2024 - Present",
          details: [],
          skills: ["TypeScript"],
          type: "work",
        },
        {
          title: "Ancient Role",
          organization: "Then Corp",
          period: "January 2010 - December 2012",
          details: [],
          skills: ["COBOL"],
          type: "work",
        },
      ];

      const names = getTopSkillsLastFiveYears(mockData).map((skill) => skill.name);
      expect(names).toContain("TypeScript");
      expect(names).not.toContain("COBOL");
    });

    it("should report a lifetime total duration rather than one clipped to five years", () => {
      const mockData: CVEntry[] = [
        {
          title: "Long Haul",
          organization: "Same Corp",
          period: "January 2010 - Present",
          details: [],
          skills: ["Software Engineering"],
          type: "work",
        },
      ];

      const [topSkill] = getTopSkillsLastFiveYears(mockData);
      // A window-clipped duration could never exceed 60 months.
      expect(topSkill?.duration).toBeGreaterThan(NUMBER_60);
    });
  });

  describe("cvData", () => {
    it("places the current INA Digital Edu role directly after About Me, as the newest work entry", () => {
      expect(cvData[0]).toMatchObject({ type: "about", title: "About Me" });
      expect(cvData[1]).toMatchObject({
        type: "work",
        title: "Senior Engineering Manager",
        organization: "INA Digital Edu",
        period: "November 2026 - Present",
        employmentType: "Contract",
        location: "Jakarta, Indonesia",
        locationType: "Remote",
        aiSkills: ["AI agents and agentic workflows"],
      });
      expect(cvData.at(1)?.details).toHaveLength(NUMBER_8);
      expect(cvData.at(1)?.programmingLanguages).toBeUndefined();
      expect(cvData.at(1)?.frameworks).toBeUndefined();
    });
  });
});

describe("data.ts edge cases", () => {
  it("counts no months when every period ends before it starts", () => {
    expect(
      calculateTotalDuration([
        { start: new Date(YEAR_2022, NUMBER_6, 1).getTime(), end: new Date(YEAR_2020, 0, 1).getTime() },
      ]),
    ).toBe(0);
  });

  it("skips an entry whose period has no end to read", () => {
    expect(getTopSkillsLastFiveYears([{ period: "January 2020", skills: ["Go"] }])).toEqual([]);
  });
});
