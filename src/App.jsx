import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Flame,
  History,
  Home,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  TriangleAlert,
  X,
  XCircle,
} from "lucide-react";

import { Html5Qrcode } from "html5-qrcode";
const API_URL =
  "https://script.google.com/macros/s/AKfycbwPX70IpwywzumgNqCw75Ha2tF7Pw-gvX7uDebL4_AaIt00InrBt7ehgKRFyOwogAE/exec";

const CHECKLISTS = {
  "STANDARD": [
    "ถังอยู่ในตำแหน่งที่กำหนดและมีป้ายชี้บ่ง",
    "ตัวถังไม่มีรอยบุบ สนิม หรือการชำรุด",
    "เข็มเกจวัดแรงดันอยู่ในโซนสีเขียว",
    "สลักนิรภัยและซีลอยู่ในสภาพสมบูรณ์",
    "สายฉีดและหัวฉีดไม่แตก อุดตัน หรือผุกร่อน",
    "ไม่มีสิ่งกีดขวางและเข้าถึงได้ง่าย",
    "ฉลากและวิธีใช้มองเห็นและอ่านได้ชัดเจน",
    "ขายึดหรือตู้เก็บอยู่ในสภาพพร้อมใช้งาน",
    "ไม่พบความผิดปกติอื่นที่กระทบต่อการใช้งาน",
  ],

  CO2: [
    "ถังอยู่ในตำแหน่งที่กำหนดและมีป้ายชี้บ่ง",
    "ตัวถังไม่มีรอยบุบ สนิม หรือการชำรุด",
    "น้ำหนักปกติไม่เกิน 30Kg.",
    "สลักนิรภัยและซีลอยู่ในสภาพสมบูรณ์",
    "สายฉีดและกรวยฉีดไม่แตกหรืออุดตัน",
    "ไม่มีสิ่งกีดขวางและเข้าถึงได้ง่าย",
    "ฉลากและวิธีใช้มองเห็นและอ่านได้ชัดเจน",
    "ขายึดหรือตู้เก็บอยู่ในสภาพพร้อมใช้งาน",
    "ไม่พบความผิดปกติอื่นที่กระทบต่อการใช้งาน",
  ],
};
// Map extinguisher type to checklist group
const TYPE_TO_CHECKLIST = {
  "DRY CHEMICAL": "STANDARD",
  "SC-AFFF+": "STANDARD",
  "F-500": "STANDARD",
  "CO2": "CO2",
};


function getChecklistForType(type) {
  const normalizedType = String(type || "")
    .trim()
    .toUpperCase();

  const group =
    TYPE_TO_CHECKLIST[normalizedType];

  return CHECKLISTS[group] || [];
}
function getWeekStart() {
  const now = new Date();

  const day = now.getDay();

  const daysSinceMonday =
    day === 0
      ? 6
      : day - 1;

  const monday = new Date(now);

  monday.setDate(
    now.getDate() - daysSinceMonday
  );

  monday.setHours(
    0, 0, 0, 0
  );

  return monday;
}

function StatusBadge({ status }) {
  const css =
    status === "PASS"
      ? "badge badge-pass"
      : status === "NG"
      ? "badge badge-ng"
      : "badge badge-pending";

  return <span className={css}>{status}</span>;
}

function StatCard({ title, value, type, icon: Icon }) {
  return (
    <div className={`stat-card stat-${type}`}>
      <div className="stat-icon">
        <Icon size={22} />
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-title">{title}</div>
    </div>
  );
}

export default function App() {
  const [items, setItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [replacementHistory,setReplacementHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncMessage, setSyncMessage] = useState ("กำลังโหลดข้อมูล...");
  const [page, setPage] = useState(() => {
  const params =
    new URLSearchParams(
      window.location.search
    );

  return params.get("code")
    ? "directQrLoading"
    : "home";
});

  const [search, setSearch] = useState("");
  const [registryFilter,setRegistryFilter] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [selectedHistory,setSelectedHistory] = useState(null);
  const [duplicateInspection,setDuplicateInspection] = useState(null);
  const [directQrItem,setDirectQrItem] = useState(null);
  const [directQrProcessed,setDirectQrProcessed] = useState(false);
  const [historySearch,setHistorySearch] = useState("");
  const [historyFilter,setHistoryFilter] = useState("ALL");
  const [historyFrom,setHistoryFrom] = useState("");
  const [historyTo,setHistoryTo] = useState("");
  const [masterMode, setMasterMode] = useState("add");
  const [masterForm, setMasterForm] =
  useState({
    code: "",
    type: "Dry Chemical",
    size: "",

    area: "",
    location: "",
    kumi: "",
    responsible: "",

    manufactureDate: "",
    expiryDate: "",

    status: "ACTIVE",
    replacementStatus: "NONE",
  });
  const [replacementItem,setReplacementItem] = useState(null);
  const [
  replacementForm,
  setReplacementForm
] = useState({
  code: "",

  type: "Dry Chemical",
  size: "",

  area: "",
  location: "",
  kumi: "",
  responsible: "",

  manufactureDate: "",
  expiryDate: "",

});


  const [answers, setAnswers] = useState([]);
  const [inspector, setInspector] = useState(
    localStorage.getItem("firecheck70_inspector") || ""
  );
  const [note, setNote] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [qrFallback, setQrFallback] = useState("");
  const [expiryFilter, setExpiryFilter] = useState("ALL");
  const scannerRef = useRef(null);
  const scannerRunningRef = useRef(false);
  
  const completed = items.filter(
    (item) => item.lastResult !== "PENDING").length;
  const ng = items.filter(
    (item) => item.lastResult === "NG").length;
  const pending = items.length - completed;
  const expiringSoon = items.filter(
  (item) => {
    const info =
      getExpiryInfo(
        item.expiryDate
      );

    return (
      info.status === "EXPIRING"
    );
  }
).length;

const expired = items.filter(
  (item) => {
    const info =
      getExpiryInfo(
        item.expiryDate
      );

    return (
      info.status === "EXPIRED"
    );
  }
).length;

const requestReplacement =
  items.filter(
    (item) =>
      item.replacementStatus ===
      "Request Replacement"
  ).length;

const procurement =
  items.filter(
    (item) =>
      item.replacementStatus ===
      "Procurement"
  ).length;

const replacement =
  items.filter(
    (item) =>
      item.replacementStatus ===
      "Replacement"
  ).length;

const completedReplacement =
  items.filter(
    (item) =>
      item.replacementStatus ===
      "Completed Replacement"
  ).length;

const expiryItems =
  items.filter((item) => {
    const info =
      getExpiryInfo(
        item.expiryDate
      );

    return (
      info.status === "EXPIRING" ||
      info.status === "EXPIRED" ||
      (
        item.replacementStatus &&
        item.replacementStatus !==
          "NONE"
      )
    );
  });

const filteredExpiryItems =
  expiryItems.filter((item) => {
    const info =
      getExpiryInfo(
        item.expiryDate
      );

    if (
      expiryFilter === "ALL"
    ) {
      return true;
    }

    if (
      expiryFilter ===
      "EXPIRING"
    ) {
      return (
        info.status ===
        "EXPIRING"
      );
    }

    if (
      expiryFilter ===
      "EXPIRED"
    ) {
      return (
        info.status ===
        "EXPIRED"
      );
    }

    if (
      expiryFilter ===
      "IN PROGRESS"
    ) {
      return [
        "Request Replacement",
        "Procurement",
        "Replacement",
      ].includes(
        item.replacementStatus
      );
    }

    if (
      expiryFilter ===
      "COMPLETED"
    ) {
      return (
        item.replacementStatus ===
        "Completed Replacement"
      );
    }

    return true;
  });
  
const weekStart =
  getWeekStart();

const latestReplacementByCode =
  new Map();


replacementHistory.forEach(
  (record) => {
    const code =
      String(
        record.code || ""
      )
        .trim()
        .toUpperCase();

    if (
      !code ||
      !record.replacedAt
    ) {
      return;
    }

    const replacedTime =
      new Date(
        record.replacedAt
      ).getTime();

    if (
      Number.isNaN(
        replacedTime
      )
    ) {
      return;
    }

    const previousTime =
      latestReplacementByCode.get(
        code
      );

    if (
      previousTime === undefined ||
      replacedTime >
        previousTime
    ) {
      latestReplacementByCode.set(
        code,
        replacedTime
      );
    }
  }
);


const weeklyLogs =
  logs.filter((log) => {
    if (
      !log.inspectedAt
    ) {
      return false;
    }

    const inspectedTime =
      new Date(
        log.inspectedAt
      ).getTime();

    if (
      Number.isNaN(
        inspectedTime
      )
    ) {
      return false;
    }

    const code =
      String(
        log.extinguisherCode || ""
      )
        .trim()
        .toUpperCase();

    if (!code) {
      return false;
    }

    const replacementTime =
      latestReplacementByCode.get(
        code
      );

    const effectiveStartTime =
      replacementTime !== undefined
        ? Math.max(
            weekStart.getTime(),
            replacementTime
          )
        : weekStart.getTime();

    return (
      inspectedTime >=
      effectiveStartTime
    );
  });
  
const weeklyCodes =
  new Set(
    weeklyLogs.map(
      (log) =>
        String(
          log.extinguisherCode || ""
        )
          .trim()
          .toUpperCase()
    )
  );

const activeItems =
  items.filter(
    (item) =>
      item.status === "ACTIVE"
  );

const inspectedThisWeek =
  activeItems.filter(
    (item) =>
      weeklyCodes.has(item.code)
  ).length;

const pendingThisWeek =
  activeItems.length -
  inspectedThisWeek;
const latestWeeklyInspection =
  new Map();

weeklyLogs.forEach((log) => {
  const code = String(
    log.extinguisherCode || ""
  )
    .trim()
    .toUpperCase();

  if (
    !code ||
    !log.inspectedAt
  ) {
    return;
  }

  const inspectedTime =
    new Date(
      log.inspectedAt
    ).getTime();

  if (
    Number.isNaN(
      inspectedTime
    )
  ) {
    return;
  }

  const previous =
    latestWeeklyInspection.get(
      code
    );

  if (
    !previous ||
    inspectedTime >
      previous.inspectedTime
  ) {
    latestWeeklyInspection.set(
      code,
      {
        ...log,

        inspectedTime,

        result: String(
          log.result ||
          "PENDING"
        )
          .trim()
          .toUpperCase(),
      }
    );
  }
});


function getLatestWeeklyInspection(
  code
) {
  const normalizedCode =
    String(code || "")
      .trim()
      .toUpperCase();

  return (
    latestWeeklyInspection.get(
      normalizedCode
    ) || null
  );
}


function getWeeklyCheckStatus(
  code
) {
  return (
    getLatestWeeklyInspection(
      code
    )?.result ||
    "PENDING"
  );
}
 
const passThisWeek =
  activeItems.filter(
    (item) =>
      getWeeklyCheckStatus(
        item.code
      ) === "PASS"
  ).length;

const ngThisWeek =
  activeItems.filter(
    (item) =>
      getWeeklyCheckStatus(
        item.code
      ) === "NG"
  ).length;

const weeklyCompletion =
  activeItems.length > 0
    ? Math.round(
        (
          inspectedThisWeek /
          activeItems.length
        ) * 100
      )
    : 0;
  const preferredKumiOrder = [
  "Receiving",
  "Packing FLP",
  "Packing SET",
  "Vanning",
  "SPO/CPO",
  "Safety team",
];


const kumiGroups =
  Array.from(
    new Set(
      activeItems
        .map((item) =>
          String(
            item.kumi || ""
          ).trim()
        )
        .filter(Boolean)
    )
  )
  .sort((a, b) => {

    const aIndex =
      preferredKumiOrder.findIndex(
        (name) =>
          name.toLowerCase() ===
          a.toLowerCase()
      );

    const bIndex =
      preferredKumiOrder.findIndex(
        (name) =>
          name.toLowerCase() ===
          b.toLowerCase()
      );


    if (
      aIndex !== -1 &&
      bIndex !== -1
    ) {
      return aIndex - bIndex;
    }


    if (aIndex !== -1) {
      return -1;
    }


    if (bIndex !== -1) {
      return 1;
    }


    return a.localeCompare(
      b,
      undefined,
      {
        sensitivity: "base",
      }
    );
  });


const kumiMonitoring =
  kumiGroups.map((kumi) => {

    const kumiItems =
      activeItems.filter(
        (item) =>
          String(
            item.kumi || ""
          )
            .trim()
            .toLowerCase() ===
          kumi.toLowerCase()
      );

    const total =
      kumiItems.length;

    const pass =
      kumiItems.filter(
        (item) =>
          getWeeklyCheckStatus(
            item.code
          ) === "PASS"
      ).length;

    const ng =
      kumiItems.filter(
        (item) =>
          getWeeklyCheckStatus(
            item.code
          ) === "NG"
      ).length;

    const pending =
      kumiItems.filter(
        (item) =>
          getWeeklyCheckStatus(
            item.code
          ) === "PENDING"
      ).length;

    const checked =
      pass + ng;

    const progress =
      total > 0
        ? Math.round(
            (
              checked /
              total
            ) * 100
          )
        : 0;

    return {
      kumi,
      total,
      checked,
      pass,
      pending,
      ng,
      progress,
    };
  });
  
  const filteredItems =
  useMemo(() => {
    const text =
      search
        .toLowerCase()
        .trim();

    return items.filter((item) => {
      const searchText = [
        item.code,
        item.type,
        item.size,
        item.area,
        item.location,
        item.kumi,
        item.responsible,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !text ||
        searchText.includes(text);

      const weeklyStatus =
        getWeeklyCheckStatus(
          item.code
        );

      const matchesStatus =
        registryFilter === "ALL" ||
        weeklyStatus ===
          registryFilter;

      return (
        matchesSearch &&
        matchesStatus
      );
    });
  }, [
    items,
    search,
    registryFilter,
    logs,
    replacementHistory,
  ]);

const filteredHistory =
  useMemo(() => {

    const searchText =
      historySearch
        .trim()
        .toLowerCase();

    const fromDate =
      historyFrom
        ? new Date(
            `${historyFrom}T00:00:00`
          )
        : null;

    const toDate =
      historyTo
        ? new Date(
            `${historyTo}T23:59:59.999`
          )
        : null;


    return [...logs]
      .filter((log) => {

        const inspectedDate =
          new Date(
            log.inspectedAt
          );


        const matchesSearch =
          !searchText ||
          [
            log.extinguisherCode,
            log.inspector,
            log.note,
          ]
            .join(" ")
            .toLowerCase()
            .includes(
              searchText
            );


        const matchesResult =
          historyFilter ===
            "ALL" ||
          log.result ===
            historyFilter;


        const matchesFrom =
          !fromDate ||
          inspectedDate >=
            fromDate;


        const matchesTo =
          !toDate ||
          inspectedDate <=
            toDate;


        return (
          matchesSearch &&
          matchesResult &&
          matchesFrom &&
          matchesTo
        );
      })

      .sort(
        (a, b) =>
          new Date(
            b.inspectedAt
          ) -
          new Date(
            a.inspectedAt
          )
      );

  }, [
    logs,
    historySearch,
    historyFilter,
    historyFrom,
    historyTo,
  ]);

  const historyDeleteCount =
  useMemo(() => {

    if (
      !historyFrom ||
      !historyTo
    ) {
      return 0;
    }

    const fromDate =
      new Date(
        `${historyFrom}T00:00:00`
      );

    const toDate =
      new Date(
        `${historyTo}T23:59:59.999`
      );

    return logs.filter(
      (log) => {

        if (
          !log.inspectedAt
        ) {
          return false;
        }

        const inspectedDate =
          new Date(
            log.inspectedAt
          );

        return (
          inspectedDate >=
            fromDate &&
          inspectedDate <=
            toDate
        );
      }
    ).length;

  }, [
    logs,
    historyFrom,
    historyTo,
  ]);
  
function mapExtinguisher(row) {
  const code = String(
    row.Code ??
    row.code ??
    ""
  )
    .trim()
    .toUpperCase();

  const rawType = String(
    row.Type ??
    row.type ??
    ""
  ).trim();

  return {
    code,

    type: rawType,

    size: String(
      row.Size ??
      row.size ??
      ""
    ).trim(),

    area: String(
      row.Area ??
      row.area ??
      ""
    ).trim(),

    location: String(
      row.Location ??
      row.location ??
      ""
    ).trim(),

    kumi: String(
      row.KUMI ??
      row.Kumi ??
      row.kumi ??
      "UNASSIGNED"
    ).trim(),

    responsible: String(
      row.Responsible ??
      row.responsible ??
      ""
    ).trim(),

    manufactureDate:
      row.ManufactureDate ??
      row.manufactureDate ??
      null,

    expiryDate:
      row.ExpiryDate ??
      row.expiryDate ??
      null,

    status: String(
      row.Status ??
      row.status ??
      "ACTIVE"
    )
      .trim()
      .toUpperCase(),

    replacementStatus: (() => {
  const value =
    String(
      row.ReplacementStatus ??
      row.replacementStatus ??
      "NONE"
    ).trim();

  if (
    value === "Verification" ||
    value === "Completed"
  ) {
    return "Completed Replacement";
  }

  return value;
})(),

    lastResult: String(
      row.LastResult ??
      row.lastResult ??
      "PENDING"
    )
      .trim()
      .toUpperCase(),

    lastInspection:
      row.LastInspection ??
      row.lastInspection ??
      null,

    replacedBy: String(
      row.ReplacedBy ??
      row.replacedBy ??
      ""
    ).trim(),

    replaces: String(
      row.Replaces ??
      row.replaces ??
      ""
    ).trim(),
  };
}


function getExpiryInfo(expiryDate) {
  if (!expiryDate) {
    return {
      status: "NO EXPIRY DATE",
      days: null,
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry =
    new Date(expiryDate);

  expiry.setHours(0, 0, 0, 0);

  const diffMs =
    expiry.getTime() -
    today.getTime();

  const days =
    Math.ceil(
      diffMs /
      (1000 * 60 * 60 * 24)
    );

  if (days < 0) {
    return {
      status: "EXPIRED",
      days,
    };
  }

  if (days <= 120) {
    return {
      status: "EXPIRING",
      days,
    };
  }

  return {
    status: "NORMAL",
    days,
  };
}
  
  function mapInspection(row) {
  let checklist = [];

  try {
    checklist = row.ChecklistJSON
      ? JSON.parse(row.ChecklistJSON)
      : [];
  } catch {
    checklist = [];
  }

  return {
    inspectionId:
      row.InspectionID || "",

    extinguisherCode:
      row.ExtinguisherCode || "",

    inspectedAt:
      row.InspectedAt || "",

    inspector:
      row.Inspector || "",

    result:
      row.Result || "",

    checklist,

    note:
      row.Note || "",
  };
}

  function mapReplacementHistory(row) {
  return {
    replacementId:
      row.ReplacementID || "",

    code:
      String(
        row.Code || ""
      )
        .trim()
        .toUpperCase(),

    replacedAt:
      row.ReplacedAt || "",

    oldType:
      row.OldType || "",

    oldSize:
      row.OldSize || "",

    oldArea:
      row.OldArea || "",

    oldLocation:
      row.OldLocation || "",

    oldKumi:
      row.OldKUMI || "",

    oldResponsible:
      row.OldResponsible || "",

    oldManufactureDate:
      row.OldManufactureDate || "",

    oldExpiryDate:
      row.OldExpiryDate || "",

    oldStatus:
      row.OldStatus || "",

    oldReplacementStatus:
      row.OldReplacementStatus || "",

    oldLastResult:
      row.OldLastResult || "",

    oldLastInspection:
      row.OldLastInspection || "",

    newType:
      row.NewType || "",

    newSize:
      row.NewSize || "",

    newArea:
      row.NewArea || "",

    newLocation:
      row.NewLocation || "",

    newKumi:
      row.NewKUMI || "",

    newResponsible:
      row.NewResponsible || "",

    newManufactureDate:
      row.NewManufactureDate || "",

    newExpiryDate:
      row.NewExpiryDate || "",
  };
}

async function loadOnlineData() {
  setLoading(true);
  setSyncMessage("กำลังโหลดข้อมูลออนไลน์...");

  try {
    const masterUrl =
      `${API_URL}?action=extinguishers`;

    const historyUrl =
      `${API_URL}?action=inspections`;

    const replacementHistoryUrl =
     `${API_URL}?action=replacementHistory`;

    const responses =
  await Promise.all([
    fetch(masterUrl, {
      cache: "no-store",
    }),

    fetch(historyUrl, {
      cache: "no-store",
    }),

    fetch(
      replacementHistoryUrl,
      {
        cache: "no-store",
      }
    ),
  ]);

    const masterResponse =
      await responses[0].json();

    const historyResponse =
      await responses[1].json();

    const replacementHistoryResponse =
      await responses[2].json();

    if (!masterResponse.success) {
      throw new Error(
        masterResponse.message ||
        "Cannot load extinguishers"
      );
    }

    if (!historyResponse.success) {
      throw new Error(
        historyResponse.message ||
        "Cannot load inspections"
      );
    }

if (
  !replacementHistoryResponse.success
) {
  throw new Error(
    replacementHistoryResponse.message ||
    "Cannot load replacement history"
  );
}
    
    const onlineItems =
  Array.isArray(
    masterResponse.data
  )
    ? masterResponse.data
        .map(mapExtinguisher)
        .filter(
          (item) => item.code
        )
    : [];

const onlineLogs =
  Array.isArray(
    historyResponse.data
  )
    ? historyResponse.data
        .map(mapInspection)
    : [];

    const onlineReplacementHistory =
  Array.isArray(
    replacementHistoryResponse.data
  )
    ? replacementHistoryResponse
        .data
        .map(
          mapReplacementHistory
        )
        .filter(
          (record) =>
            record.code &&
            record.replacedAt
        )
    : [];

    setItems(onlineItems);
    setLogs(onlineLogs);
    setReplacementHistory(onlineReplacementHistory);
    setSyncMessage(
      `เชื่อมต่อฐานข้อมูลแล้ว ${onlineItems.length} จุด`
    );
  } catch (error) {
    console.error(
      "Load online data error:",
      error
    );

    setSyncMessage(
      "โหลดข้อมูลออนไลน์ไม่สำเร็จ"
    );

    alert(
      "ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้ กรุณาตรวจสอบอินเทอร์เน็ตและ Apps Script API"
    );
  } finally {
    setLoading(false);
  }
}

  
  async function stopCamera() {
    const scanner = scannerRef.current;

    if (!scanner) {
      scannerRunningRef.current = false;
      setCameraActive(false);
      return;
    }

    try {
      if (scannerRunningRef.current) {
        await scanner.stop();
      }
    } catch (error) {
      console.log("Scanner stop:", error);
    }

    try {
      await scanner.clear();
    } catch (error) {
      console.log("Scanner clear:", error);
    }

    scannerRef.current = null;
    scannerRunningRef.current = false;
    setCameraActive(false);
  }

  function goToPage(nextPage) {
    stopCamera();
    setPage(nextPage);
  }
  
function openAddMaster() {
  setMasterMode("add");

  setMasterForm({
    code: "",
    type: "Dry Chemical",
    size: "",

    area: "",
    location: "",
    kumi: "",
    responsible: "",
    
    manufactureDate: "",
    expiryDate: "",
    
    status: "ACTIVE",
    replacementStatus: "NONE",
  });

  setPage("masterForm");
}

  function openEditMaster(item) {
  setMasterMode("edit");

  setMasterForm({
    code: item.code || "",
    type:
      item.type ||
      "Dry Chemical",

    size:
      item.size || "",

    area:
      item.area || "",

    location:
      item.location || "",

    kumi:
      item.kumi || "",

    responsible:
    item.responsible || "",
    
    manufactureDate:
      item.manufactureDate
        ? String(
            item.manufactureDate
          ).slice(0, 10)
        : "",

    expiryDate:
      item.expiryDate
        ? String(
            item.expiryDate
          ).slice(0, 10)
        : "",

    status:
      item.status ||
      "ACTIVE",

    replacementStatus:
      item.replacementStatus ||
      "NONE",
  });

  setPage("masterForm");
}

  function updateMasterField(
  field,
  value
) {
  setMasterForm(
    (previous) => ({
      ...previous,
      [field]: value,
    })
  );
}

  async function saveMaster() {
  const code =
    masterForm.code
      .trim()
      .toUpperCase();

  const type =
    masterForm.type.trim();

  const area =
    masterForm.area.trim();
    
  const location =
    masterForm.location.trim();

  const kumi =
    masterForm.kumi.trim();

  const responsible =
  masterForm.responsible.trim();

    
  // 1. Validation
  if (!code) {
    alert(
      "กรุณากรอกรหัสถังดับเพลิง"
    );
    return;
  }

  if (!type) {
    alert(
      "กรุณาเลือกประเภทถัง"
    );
    return;
  }

  if (!area) {
  alert(
    "กรุณากรอก Area"
  );
  return;
}

  if (!location) {
    alert(
      "กรุณากรอกตำแหน่งติดตั้ง"
    );
    return;
  }

  if (!kumi) {
  alert(
    "กรุณาระบุ KUMI"
  );
  return;
}

  if (!responsible) {
  alert(
    "กรุณาระบุผู้รับผิดชอบ"
  );
  return;
}
    

  if (!masterForm.expiryDate) {
    alert(
      "กรุณาระบุวันหมดอายุ"
    );
    return;
  }


  // 2. เตรียมข้อมูลส่งไป Google Apps Script
  const payload = {
    action:
      masterMode === "add"
        ? "addExtinguisher"
        : "updateExtinguisher",

    code,
    type,

    size:
      masterForm.size.trim(),

    area,

    location,

    kumi,

    responsible,
    
    manufactureDate:
      masterForm.manufactureDate,

    expiryDate:
      masterForm.expiryDate,

    status:
      masterForm.status,

    replacementStatus:
      masterForm.replacementStatus,
  };


  // 3. เปลี่ยนสถานะบนหน้าจอ
  setSyncMessage(
    "กำลังบันทึก Master..."
  );


  // 4. เริ่ม Saving
  setSaving(true);


  try {
    // 5. ส่งข้อมูลไป Apps Script
    const response =
      await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "text/plain;charset=utf-8",
          },

          body:
            JSON.stringify(payload),
        }
      );


    if (!response.ok) {
      throw new Error(
        `HTTP error: ${response.status}`
      );
    }


    const data =
      await response.json();


    if (!data.success) {
      throw new Error(
        data.message ||
        "Master save failed"
      );
    }


    // โหลด Master ล่าสุดกลับมา
    await loadOnlineData();


    setSyncMessage(
      masterMode === "add"
        ? "เพิ่ม Master เรียบร้อย"
        : "แก้ไข Master เรียบร้อย"
    );


    alert(
      masterMode === "add"
        ? `เพิ่ม ${code} เรียบร้อย`
        : `แก้ไข ${code} เรียบร้อย`
    );


    setPage("list");


  } catch (error) {
    console.error(
      "Master save error:",
      error
    );


    setSyncMessage(
      "บันทึก Master ไม่สำเร็จ"
    );


    alert(
      error.message ||
      "ไม่สามารถบันทึก Master ได้"
    );


  } finally {
    // 6. สำเร็จหรือ Error ก็ต้องปิด Saving
    setSaving(false);
  }
}

  async function deactivateMaster(
  item
) {
  if (!item) {
    return;
  }

  const confirmed =
    window.confirm(
      `ต้องการเปลี่ยน ${item.code} เป็น INACTIVE หรือไม่?\n\nประวัติการตรวจจะยังคงอยู่`
    );

  if (!confirmed) {
    return;
  }

  setSaving(true);

  setSyncMessage(
    `กำลัง Deactivate ${item.code}...`
  );

  try {
    const response =
      await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "text/plain;charset=utf-8",
          },

          body:
            JSON.stringify({
              action:
                "deactivateExtinguisher",

              code:
                item.code,
            }),
        }
      );

    const data =
      await response.json();

    if (!data.success) {
      throw new Error(
        data.message ||
        "Deactivate failed"
      );
    }

    await loadOnlineData();

    setSyncMessage(
      `${item.code} เปลี่ยนเป็น INACTIVE แล้ว`
    );

    alert(
      `${item.code} Deactivate เรียบร้อย`
    );

    setPage("list");

  } catch (error) {
    console.error(
      "Deactivate error:",
      error
    );

    alert(
      error.message ||
      "ไม่สามารถ Deactivate ได้"
    );

  } finally {
    setSaving(false);
  }
}

async function changeReplacementStatus(
  item,
  newStatus
) {
  if (!item) {
    return;
  }

  setSaving(true);

  setSyncMessage(
    `กำลัง Update ${item.code}...`
  );

  try {
    const response =
      await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "text/plain;charset=utf-8",
          },

          body:
            JSON.stringify({
              action:
                "updateReplacementStatus",

              code:
                item.code,

              replacementStatus:
                newStatus,
            }),
        }
      );

    if (!response.ok) {
      throw new Error(
        `HTTP error: ${response.status}`
      );
    }

    const data =
      await response.json();

    if (!data.success) {
      throw new Error(
        data.message ||
        "Status update failed"
      );
    }

    await loadOnlineData();

    setSyncMessage(
      `${item.code} → ${newStatus}`
    );

  } catch (error) {
    console.error(
      "Replacement status error:",
      error
    );

    alert(
      error.message ||
      "ไม่สามารถ Update Replacement Status ได้"
    );

  } finally {
    setSaving(false);
  }
}

  function handleReplacementStatusChange(
  item,
  newStatus
) {
  if (!item) {
    return;
  }

  if (
    newStatus ===
    "Completed Replacement"
  ) {
    openReplacementCompletion(
      item
    );

    return;
  }

  if (
    newStatus ===
    "No Replacement"
  ) {
    const confirmed =
      window.confirm(
        `ยืนยันว่าไม่มีถังมาทดแทน ${item.code} หรือไม่?\n\n` +
        `ระบบจะเปลี่ยน Status ของถังเป็น INACTIVE`
      );

    if (!confirmed) {
      return;
    }
  }

  changeReplacementStatus(
    item,
    newStatus
  );
}

  
  
  function openReplacementCompletion(item) {
  if (!item) {
    return;
  }

  setReplacementItem(item);

  setReplacementForm({
    code:
      item.code || "",

    type:
      item.type ||
      "Dry Chemical",

    size:
      item.size || "",

    area:
      item.area || "",

    location:
      item.location || "",

    kumi:
      item.kumi || "",

    responsible:
      item.responsible || "",

    manufactureDate: "",
    expiryDate: "",

  });

  setPage(
    "replacementComplete"
  );
}

function updateReplacementField(
  field,
  value
) {
  setReplacementForm(
    (previous) => ({
      ...previous,
      [field]: value,
    })
  );
}

 async function completeReplacement() {
  if (!replacementItem) {
    alert(
      "ไม่พบข้อมูลถังเดิม"
    );

    return;
  }

  const code =
    String(
      replacementItem.code || ""
    )
      .trim()
      .toUpperCase();

  if (!code) {
    alert(
      "ไม่พบรหัสอ้างอิงเดิม"
    );

    return;
  }

  if (
    !replacementForm.type.trim()
  ) {
    alert(
      "กรุณาเลือกประเภทถังใหม่"
    );

    return;
  }

  if (
    !replacementForm.size.trim()
  ) {
    alert(
      "กรุณากรอกขนาดถังใหม่"
    );

    return;
  }

  if (
    !replacementForm.area.trim()
  ) {
    alert(
      "กรุณากรอก Area"
    );

    return;
  }

  if (
    !replacementForm.location.trim()
  ) {
    alert(
      "กรุณากรอกตำแหน่งติดตั้ง"
    );

    return;
  }

  if (
    !replacementForm.kumi.trim()
  ) {
    alert(
      "กรุณาระบุ KUMI"
    );

    return;
  }

  if (
    !replacementForm.responsible.trim()
  ) {
    alert(
      "กรุณาระบุผู้รับผิดชอบ"
    );

    return;
  }

  if (
    !replacementForm.manufactureDate
  ) {
    alert(
      "กรุณาระบุวันที่ผลิตถังใหม่"
    );

    return;
  }

  if (
    !replacementForm.expiryDate
  ) {
    alert(
      "กรุณาระบุวันหมดอายุถังใหม่"
    );

    return;
  }

  const manufactureDate =
    new Date(
      replacementForm.manufactureDate
    );

  const expiryDate =
    new Date(
      replacementForm.expiryDate
    );

  if (
    Number.isNaN(
      manufactureDate.getTime()
    ) ||
    Number.isNaN(
      expiryDate.getTime()
    )
  ) {
    alert(
      "รูปแบบวันที่ผลิตหรือวันหมดอายุไม่ถูกต้อง"
    );

    return;
  }

  if (
    expiryDate <= manufactureDate
  ) {
    alert(
      "วันหมดอายุต้องอยู่หลังวันที่ผลิต"
    );

    return;
  }

  const confirmed =
    window.confirm(
      `ยืนยัน Completed Replacement?\n\n` +
      `รหัสอ้างอิงเดิม: ${code}\n` +
      `Type ถังใหม่: ${replacementForm.type.trim()}\n` +
      `Size: ${replacementForm.size.trim()}\n` +
      `Location: ${replacementForm.location.trim()}\n\n` +
      `ระบบจะใช้ Code และ QR Code เดิม\n` +
      `Status จะยังคงเป็น ACTIVE\n` +
      `Last Result จะเปลี่ยนเป็น PENDING`
    );

  if (!confirmed) {
    return;
  }

  setSaving(true);

  setSyncMessage(
    "กำลังบันทึก Completed Replacement..."
  );

  try {
    const response =
      await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "text/plain;charset=utf-8",
          },

          body:
            JSON.stringify({
              action:
                "completeReplacement",

              code,

              type:
                replacementForm
                  .type
                  .trim(),

              size:
                replacementForm
                  .size
                  .trim(),

              area:
                replacementForm
                  .area
                  .trim(),

              location:
                replacementForm
                  .location
                  .trim(),

              kumi:
                replacementForm
                  .kumi
                  .trim(),

              responsible:
                replacementForm
                  .responsible
                  .trim(),

              manufactureDate:
                replacementForm
                  .manufactureDate,

              expiryDate:
                replacementForm
                  .expiryDate,
            }),
        }
      );

    if (!response.ok) {
      throw new Error(
        `HTTP error: ${response.status}`
      );
    }

    const data =
      await response.json();

    if (!data.success) {
      throw new Error(
        data.message ||
        "Completed Replacement failed"
      );
    }

    await loadOnlineData();

    setSyncMessage(
      `Completed Replacement ${code} เรียบร้อย`
    );

    alert(
      `Completed Replacement เรียบร้อย\n\n` +
      `Code และ QR Code เดิม: ${code}\n` +
      `Status: ACTIVE\n` +
      `Replacement Status: Completed Replacement\n` +
      `Last Result: PENDING`
    );

    setReplacementItem(
      null
    );

    setReplacementForm({
      code: "",

      type: "Dry Chemical",
      size: "",

      area: "",
      location: "",
      kumi: "",
      responsible: "",

      manufactureDate: "",
      expiryDate: "",

    });

    setPage(
      "expiry"
    );

  } catch (error) {
    console.error(
      "Completed Replacement error:",
      error
    );

    setSyncMessage(
      "บันทึก Completed Replacement ไม่สำเร็จ"
    );

    alert(
      error.message ||
      "ไม่สามารถบันทึก Completed Replacement ได้"
    );

  } finally {
    setSaving(false);
  }
} 

  
  
async function deleteMaster(
  item
) {
  if (!item) {
    return;
  }

  const confirmed =
    window.confirm(
      `ต้องการลบ ${item.code} ถาวรหรือไม่?\n\nจะลบได้เฉพาะถังที่ไม่มี Inspection History`
    );

  if (!confirmed) {
    return;
  }

  setSaving(true);

  setSyncMessage(
    `กำลังตรวจสอบและลบ ${item.code}...`
  );

  try {
    const response =
      await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "text/plain;charset=utf-8",
          },

          body:
            JSON.stringify({
              action:
                "deleteExtinguisher",

              code:
                item.code,
            }),
        }
      );

    const data =
      await response.json();

    if (!data.success) {
      if (data.hasHistory) {
        alert(
          `${item.code} มีประวัติการตรวจอยู่\n\nระบบไม่อนุญาตให้ลบถาวร กรุณาใช้ Deactivate แทน`
        );

        return;
      }

      throw new Error(
        data.message ||
        "Delete failed"
      );
    }

    await loadOnlineData();

    setSyncMessage(
      `ลบ ${item.code} เรียบร้อย`
    );

    alert(
      `${item.code} ถูกลบเรียบร้อย`
    );

    setPage("list");

  } catch (error) {
    console.error(
      "Delete master error:",
      error
    );

    alert(
      error.message ||
      "ไม่สามารถลบ Master ได้"
    );

  } finally {
    setSaving(false);
  }
}
  function openInspection(item) {
  stopCamera();

  if (!item) {
    alert("ไม่พบข้อมูลถังดับเพลิง");
    return;
  }

    if (
  item.status !== "ACTIVE"
) {
  alert(
    `${item.code} มีสถานะ ${item.status}\nไม่สามารถตรวจถังที่ไม่ได้ใช้งาน`
  );
  return;
}
  const checklist =
    getChecklistForType(item.type);

  if (checklist.length === 0) {
    alert(
      `ยังไม่ได้กำหนด Checklist สำหรับ Type: ${item.type}`
    );
    return;
  }

  setSelected(item);

  setAnswers(
    checklist.map(() => null)
  );

  setNote("");

  setPage("inspection");
}

function openHistoryDetail(
  log
) {
  if (!log) {
    return;
  }

  const item =
    items.find(
      (row) =>
        String(
          row.code || ""
        )
          .trim()
          .toUpperCase() ===

        String(
          log.extinguisherCode ||
          ""
        )
          .trim()
          .toUpperCase()
    ) || null;


  setSelectedHistory({
    log,
    item,
  });


  setPage(
    "historyDetail"
  );
}

function isCurrentWeekInDeleteRange() {
  if (
    !historyFrom ||
    !historyTo
  ) {
    return false;
  }

  const toDate =
    new Date(
      `${historyTo}T23:59:59.999`
    );

  return (
    toDate >=
    getWeekStart()
  );
}
  
function escapeCsvValue(value) {
  const text =
    String(
      value ?? ""
    );

  return `"${text.replace(
    /"/g,
    '""'
  )}"`;
}

  function downloadHistoryCsv() {
  if (
    filteredHistory.length === 0
  ) {
    alert(
      "ไม่มีข้อมูลประวัติสำหรับ Download"
    );

  

    return;
  }

  const headers = [
    "Inspection ID",
    "Extinguisher Code",
    "Inspection Date",
    "Inspection Time",
    "Inspector",
    "Result",
    "ถังอยู่ในตำแหน่งที่กำหนดและมีป้ายชี้บ่ง",
    "ตัวถังไม่มีรอยบุบ สนิม หรือการชำรุด",
    "เข็มเกจวัดแรงดันอยู่ในโซนเขียว / น้ำหนักอยู่ในเกณฑ์",
    "สลักนิรภัยและซีลอยู่ในสภาพสมบูรณ์",
    "สายฉีดและหัวฉีดไม่แตก อุดตัน หรือผุกร่อน",
    "ไม่มีสิ่งกีดขวางและเข้าถึงได้ง่าย",
    "ฉลากและวิธีการใช้มองเห็นและอ่านได้ชัดเจน",
    "ขายึดหรือตู้เก็บอยู่ในสภาพพร้อมใช้งาน",
    "ไม่พบความผิดปกติอื่นที่กระทบต่อการใช้งาน",
    "Note",
  ];

  const rows =
    filteredHistory.map(
      (log) => {
        const inspectedDate =
          new Date(
            log.inspectedAt
          );

        const dateText =
          inspectedDate
        
            .toLocaleDateString(
              "en-GB"
            );

        const timeText =
          inspectedDate
            .toLocaleTimeString(
              "en-GB",
              {
                hour12: false,
              }
            );

        const checklist =
          Array.isArray(
            log.checklist
          )
            ? log.checklist
            : [];

        return [
          log.inspectionId,
          log.extinguisherCode,
          dateText,
          timeText,
          log.inspector,
          log.result,
          checklist[0] || "",
          checklist[1] || "",
          checklist[2] || "",
          checklist[3] || "",
          checklist[4] || "",
          checklist[5] || "",
          checklist[6] || "",
          checklist[7] || "",
          checklist[8] || "",
          log.note || "",
        ];
      }
    );

  const csvContent = [
    headers,
    ...rows,
  ]
    .map((row) =>
      row
        .map(escapeCsvValue)
        .join(",")
    )
    .join("\r\n");

  /*
    UTF-8 BOM
    ช่วยให้ Excel อ่านภาษาไทย
    ได้ถูกต้อง
  */
  const bom = "\uFEFF";

  const blob =
    new Blob(
      [
        bom +
        csvContent
      ],
      {
        type:
          "text/csv;charset=utf-8;",
      }
    );

  const url =
    URL.createObjectURL(
      blob
    );

  const link =
    document.createElement(
      "a"
    );

  const today =
    new Date();

  const yyyy =
    today.getFullYear();

  const mm =
    String(
      today.getMonth() + 1
    ).padStart(
      2,
      "0"
    );

  const dd =
    String(
      today.getDate()
    ).padStart(
      2,
      "0"
    );

  link.href = url;

  link.download =
    `Fire_Check_History_${yyyy}-${mm}-${dd}.csv`;

  document.body.appendChild(
    link
  );

  link.click();

  document.body.removeChild(
    link
  );

  URL.revokeObjectURL(
    url
  );
}

  async function deleteHistoryByDateRange() {
  if (
    !historyFrom ||
    !historyTo
  ) {
    alert(
      "กรุณาระบุ From และ To ก่อนลบประวัติ"
    );

    return;
  }


  const fromDate =
    new Date(
      `${historyFrom}T00:00:00`
    );

  const toDate =
    new Date(
      `${historyTo}T23:59:59.999`
    );


  if (
    fromDate > toDate
  ) {
    alert(
      "วันที่ From ต้องไม่อยู่หลัง To"
    );

    return;
  }


  if (
    isCurrentWeekInDeleteRange()
  ) {
    alert(
      "ไม่สามารถลบประวัติของสัปดาห์ปัจจุบันได้"
    );

    return;
  }


  if (
    historyDeleteCount === 0
  ) {
    alert(
      "ไม่พบประวัติในช่วงวันที่ที่เลือก"
    );

    return;
  }


  const confirmed =
    window.confirm(
      `ยืนยันลบประวัติการตรวจ?\n\n` +
      `From: ${historyFrom}\n` +
      `To: ${historyTo}\n` +
      `จำนวน: ${historyDeleteCount} รายการ\n\n` +
      `แนะนำให้ Download CSV สำรองก่อนลบ\n\n` +
      `การดำเนินการนี้ไม่สามารถ Undo ได้`
    );


  if (!confirmed) {
    return;
  }


  const finalConfirm =
    window.confirm(
      `ยืนยันอีกครั้ง\n\n` +
      `ต้องการลบ ${historyDeleteCount} รายการจริงหรือไม่?`
    );


  if (!finalConfirm) {
    return;
  }


  setSaving(true);

  setSyncMessage(
    "กำลังลบประวัติการตรวจ..."
  );


  try {
    const response =
      await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "text/plain;charset=utf-8",
          },

          body:
            JSON.stringify({
              action:
                "deleteInspectionHistory",

              fromDate:
                historyFrom,

              toDate:
                historyTo,
            }),
        }
      );


    if (!response.ok) {
      throw new Error(
        `HTTP error: ${response.status}`
      );
    }


    const data =
      await response.json();


    if (!data.success) {
      throw new Error(
        data.message ||
        "Delete history failed"
      );
    }


    await loadOnlineData();


    setHistoryFrom("");
    setHistoryTo("");
    setHistorySearch("");
    setHistoryFilter("ALL");


    setSyncMessage(
      `ลบประวัติ ${data.deletedCount} รายการเรียบร้อย`
    );


    alert(
      `ลบประวัติเรียบร้อย\n\n${data.deletedCount} รายการ`
    );


  } catch (error) {
    console.error(
      "Delete history error:",
      error
    );


    setSyncMessage(
      "ลบประวัติไม่สำเร็จ"
    );


    alert(
      error.message ||
      "ไม่สามารถลบประวัติได้"
    );


  } finally {
    setSaving(false);
  }
}
  
   //DIRECT QR CODE
  function openDirectQrResult(code) {
  const normalizedCode =
    String(code || "")
      .trim()
      .toUpperCase();

  if (!normalizedCode) {
    return;
  }

  const item =
    items.find(
      (row) =>
        String(row.code || "")
          .trim()
          .toUpperCase() ===
        normalizedCode
    );

  if (!item) {
    setDirectQrItem({
      code: normalizedCode,
      item: null,
      log: null,
      status: "NOT_FOUND",
    });

    setPage("directQrResult");

    return;
  }

  const latest =
    getLatestWeeklyInspection(
      normalizedCode
    );

  const status =
    latest?.result ||
    "PENDING";

  setDirectQrItem({
    code: normalizedCode,
    item,
    log: latest,
    status,
  });

  setPage("directQrResult");
}
  
function extractExtinguisherCode(value) {
  const raw =
    String(value || "").trim();

  if (!raw) {
    return "";
  }

  try {
    const parsedUrl =
      new URL(raw);

    const code =
      parsedUrl.searchParams.get(
        "code"
      );

    if (code) {
      return decodeURIComponent(
        code
      )
        .trim()
        .toUpperCase();
    }
  } catch {
    // QR เดิมที่มีเฉพาะ FEG-xx
  }

  const codeMatch =
    raw.match(
      /[?&]code=([^&#]+)/i
    );

  if (codeMatch?.[1]) {
    return decodeURIComponent(
      codeMatch[1]
    )
      .trim()
      .toUpperCase();
  }

  return raw
    .trim()
    .toUpperCase();
}

  
  function findExtinguisher(value) {
  if (!value) {
    alert(
      "ไม่พบข้อมูลจาก QR Code"
    );
    return;
  }

  const code =
  extractExtinguisherCode(value);

  const item =
    items.find(
      (row) =>
        String(
          row.code || ""
        )
          .trim()
          .toUpperCase() ===
        code
    );

  if (!item) {
    alert(
      `ไม่พบรหัส ${code || "UNKNOWN"} ในทะเบียนถังดับเพลิง`
    );

    return;
  }

  if (
    item.status !== "ACTIVE"
  ) {
    alert(
      `${code} มีสถานะ ${item.status}\nไม่สามารถตรวจถังที่ไม่ได้ใช้งาน`
    );

    return;
  }

  const latestInspection =
    getLatestWeeklyInspection(
      code
    );

  if (latestInspection) {
    setDuplicateInspection({
      item,
      log: latestInspection,
    });

    setPage(
      "inspectionResult"
    );

    return;
  }

  openInspection(item);
}

function confirmRepeatInspection() {
  if (
    !duplicateInspection?.item
  ) {
    return;
  }

  const item =
    duplicateInspection.item;

  setDuplicateInspection(
    null
  );

  openInspection(item);
}


function cancelRepeatInspection() {
  setDuplicateInspection(
    null
  );

  setPage("scan");
}

  
  async function startCamera() {
    if (scannerRunningRef.current) {
      return;
    }

    try {
      const scanner = new Html5Qrcode("qr-reader");

      scannerRef.current = scanner;
      scannerRunningRef.current = true;

      await scanner.start(
        {
          facingMode: "environment",
        },
        {
          fps: 10,
          qrbox: {
            width: 250,
            height: 250,
          },
          aspectRatio: 1.0,
        },
        async (decodedText) => {
          if (!scannerRunningRef.current) {
            return;
          }

          scannerRunningRef.current = false;

          try {
            await scanner.stop();
          } catch (error) {
            console.log("Scanner stop after scan:", error);
          }

          try {
            await scanner.clear();
          } catch (error) {
            console.log("Scanner clear after scan:", error);
          }

          scannerRef.current = null;
          setCameraActive(false);

          findExtinguisher(decodedText);
        },
        () => {
          // ยังไม่พบ QR ในภาพปัจจุบัน
          // ให้ Scanner ทำงานต่อ
        }
      );

      setCameraActive(true);
    } catch (error) {
      console.error("QR scanner error:", error);

      if (scannerRef.current) {
        try {
          await scannerRef.current.clear();
        } catch {
          // Ignore cleanup error
        }
      }

      scannerRef.current = null;
      scannerRunningRef.current = false;
      setCameraActive(false);

      alert(
        "ไม่สามารถเปิด QR Scanner ได้ กรุณาตรวจสอบสิทธิ์กล้อง หรือใช้ช่องกรอกรหัส"
      );
    }
  }

  function updateAnswer(index, value) {
    setAnswers((previous) =>
      previous.map((answer, i) =>
        i === index ? value : answer
      )
    );
  }

  async function submitInspection() {
  if (!selected) {
    return;
  }

  if (!inspector.trim()) {
    alert("กรุณากรอกชื่อผู้ตรวจ");
    return;
  }

  const unanswered = answers.some(
    (answer) => answer === null
  );

  if (unanswered) {
    alert(
      "กรุณาตรวจสอบ Checklist ให้ครบทุกข้อ"
    );
    return;
  }

  const result =
    answers.includes("NG")
      ? "NG"
      : "PASS";

  const inspectionId =
    `INS-${Date.now()}`;

  const payload = {
    action: "saveInspection",

    inspectionId,

    extinguisherCode:
      selected.code,

    inspector:
      inspector.trim(),

    result,

    checklist:
      answers,

    note:
      note.trim(),
  };

  setSyncMessage(
    "กำลังบันทึกผลการตรวจ..."
  );
    setSaving(true);

  try {
    const response = await fetch(
      API_URL,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "text/plain;charset=utf-8",
        },

        body:
          JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      throw new Error(
        `HTTP error: ${response.status}`
      );
    }

    const resultData =
      await response.json();

    if (!resultData.success) {
      throw new Error(
        resultData.message ||
        "Save inspection failed"
      );
    }

    localStorage.setItem(
      "firecheck70_inspector",
      inspector.trim()
    );

    setSyncMessage(
      "บันทึกข้อมูลออนไลน์เรียบร้อย"
    );

    await loadOnlineData();

    setPage("success");
  } catch (error) {
    console.error(
      "Save inspection error:",
      error
    );

    setSyncMessage(
      "บันทึกข้อมูลไม่สำเร็จ"
    );

    alert(
      "ไม่สามารถบันทึกผลลง Google Sheets ได้ กรุณาตรวจสอบอินเทอร์เน็ตและ Apps Script API"
    );
  } finally {
  setSaving(false);
}
}
  
useEffect(() => {
  loadOnlineData();
}, []);

  useEffect(() => {
  if (
    loading ||
    directQrProcessed
  ) {
    return;
  }

  const params =
    new URLSearchParams(
      window.location.search
    );

  const code =
    params.get("code");

  if (!code) {
    setDirectQrProcessed(true);
    return;
  }

  if (items.length === 0) {
    return;
  }

  setDirectQrProcessed(true);

  openDirectQrResult(code);

}, [
  loading,
  items,
  directQrProcessed,
]);

  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;

      if (
        scanner &&
        scannerRunningRef.current
      ) {
        scanner.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="app">
      {saving && (
        <div className="saving-overlay">
        <div className="saving-box">
        <div className="saving-spinner" />

        <strong>
           กำลังบันทึกข้อมูล
        </strong>

        <span>
           กรุณารอสักครู่...
        </span>
      </div>
  </div>
)}
      <header className="top-header">
  <div className="header-inner">

    <div className="brand">
      <div className="brand-icon">
        <Flame size={26} />
      </div>

      <div>
        <div className="brand-title">
          FIRE EXTINGUISHER INSPECTION
        </div>

        <div className="brand-subtitle">
          MSP DEPARTMENT
        </div>
      </div>
    </div>

    <div className="header-right">
      <div className="header-datetime">
        {new Date().toLocaleString(
          "th-TH",
          {
            dateStyle: "medium",
            timeStyle: "short",
          }
        )}
      </div>

      <div className="demo-label">
        <span className="online-dot" />

        {loading
          ? "LOADING"
          : "ONLINE"}
      </div>
    </div>

  </div>
</header>

      <main className="main">
        {page === "directQrLoading" && (
  <section className="direct-qr-loading">

    <div className="saving-spinner" />

    <strong>
      กำลังตรวจสอบข้อมูลถังดับเพลิง
    </strong>

    <span>
      กรุณารอสักครู่...
    </span>

  </section>
)}
        {page === "home" && (
  <>
    <div
      style={{
        marginBottom: "12px",
        fontSize: "12px",
        color: "#64748b",
        textAlign: "center",
      }}
    >
      {syncMessage}
    </div>

    <section className="home-dashboard">
      <div className="dashboard-left">
        <div className="hero-label">
          FIRE EXTINGUISHER INSPECTION
        </div>

        <h1>
          ตรวจถังดับเพลิง
          <br />
          {activeItems.length} จุด
        </h1>

        <div className="weekly-ratio">
          Weekly checking ratio
        </div>

        <div className="progress">
          <div
            className="progress-value"
            style={{
              width: `${weeklyCompletion}%`,
            }}
          />
        </div>

        <div className="hero-summary">
          <strong>
            ตรวจแล้ว {inspectedThisWeek} จุด
          </strong>

          <strong>
            {weeklyCompletion}%
          </strong>
        </div>
      </div>

      <div className="dashboard-stats">
        <div className="hero-stat-card">
          <div className="hero-stat-icon extinguisher-icon">
            <Flame size={42} />
          </div>

          <div>
            <span>ACTIVE</span>

            <strong>
              {activeItems.length}
            </strong>
          </div>
        </div>

        <div className="hero-stat-card">
          <div className="hero-stat-icon qr-stat">
            <QrCode size={42} />
          </div>

          <div>
            <span>
              ตรวจแล้วสัปดาห์นี้
            </span>

            <strong>
              {inspectedThisWeek}
            </strong>
          </div>
        </div>

        <div className="hero-stat-card">
          <div className="hero-stat-icon pass-stat">
            OK
          </div>

          <strong className="hero-pass-number">
            {passThisWeek}
          </strong>
        </div>

        <div className="hero-stat-card">
          <div className="hero-stat-icon ng-stat">
            NG
          </div>

          <strong className="hero-ng-number">
            {ngThisWeek}
          </strong>
        </div>
      </div>
    </section>

    <button
      className="primary-button scan-main home-scan-button"
      onClick={() =>
        setPage("scan")
      }
    >
      <QrCode size={30} />

      <strong>
        สแกน QR
      </strong>

      <span>
        เพื่อเริ่มตรวจ
      </span>
    </button>

    <section className="kumi-monitoring-panel">

  <div className="kumi-monitoring-heading">
    <div>
      <strong>
        Weekly Result Monitoring by KUMI
      </strong>

      <span>
        สถานะการตรวจประจำสัปดาห์
      </span>
    </div>

    <div className="kumi-monitoring-legend">
      <span className="legend-pass">
        PASS
      </span>

      <span className="legend-pending">
        PENDING
      </span>

      <span className="legend-ng">
        NG
      </span>
    </div>
  </div>


  <div className="kumi-monitoring-table">

    <div className="kumi-monitoring-header">
      <span>KUMI</span>
      <span>TOTAL</span>
      <span>CHECKED</span>
      <span>PASS</span>
      <span>PENDING</span>
      <span>NG</span>
      <span>PROGRESS</span>
    </div>


    {kumiMonitoring.map(
      (group) => (

      <div
        className="kumi-monitoring-row"
        key={group.kumi}
      >

      <strong className="kumi-name">
  {group.kumi}
</strong>


<div className="kumi-mobile-percent">
  {group.progress}%
</div>


<div className="kumi-metric">
  <span className="kumi-mobile-label">
    TOTAL
  </span>

  <strong>
    {group.total}
  </strong>
</div>


<div className="kumi-metric">
  <span className="kumi-mobile-label">
    CHECKED
  </span>

  <strong>
    {group.checked}
  </strong>
</div>


<div className="kumi-metric kumi-pass">
  <span className="kumi-mobile-label">
    PASS
  </span>

  <strong>
    {group.pass}
  </strong>
</div>


<div className="kumi-metric kumi-pending">
  <span className="kumi-mobile-label">
    PENDING
  </span>

  <strong>
    {group.pending}
  </strong>
</div>


<div className="kumi-metric kumi-ng">
  <span className="kumi-mobile-label">
    NG
  </span>

  <strong>
    {group.ng}
  </strong>
</div>


<div className="kumi-progress-cell">

  <div className="kumi-progress">

    <div
      className={
        group.progress === 100
          ? "kumi-progress-value complete"
          : "kumi-progress-value"
      }
      style={{
        width:
          `${group.progress}%`,
      }}
    />

  </div>

  <strong>
    {group.progress}%
  </strong>

</div>

      </div>

    ))}

  </div>

</section>
    
    <section className="expiry-dashboard-panel">
      <div className="expiry-dashboard-title">
        <strong>
          Expiry & Replacement Monitoring
        </strong>

        <span>
          ติดตามสถานะถังดับเพลิง
          อายุการใช้งาน ≤ 120 วัน
        </span>
      </div>

      <div className="expiry-dashboard-content">
        <div className="expiry-big-card">
          <span>
            อายุการใช้งาน ≤ 120 วัน
          </span>

          <strong>
            {expiringSoon}
          </strong>

          <small>
            ถัง
          </small>
        </div>

        <div className="replacement-summary">
          <div className="replacement-title">
            Replacement status
          </div>

          <div>
            <span>
              Request Replacement
            </span>

            <strong>
              {requestReplacement}
            </strong>
          </div>

          <div>
            <span>
              Procurement
            </span>

            <strong>
              {procurement}
            </strong>
          </div>

          <div>
            <span>
              Replacement
            </span>

            <strong>
              {replacement}
            </strong>
          </div>

          <div>
            <span>
             Completed Replacement
            </span>

            <strong>
              {completedReplacement}
            </strong>
          </div>
        </div>
      </div>

      <button
        className="expiry-open-button"
        onClick={() =>
          setPage("expiry")
        }
      >
        เปิดรายการ Expiry Monitoring
      </button>
    </section>
  </>
)}

        {page === "scan" && (
          <section className="scan-page">
            <h1>สแกน QR Code</h1>

            <p className="page-description">
  สแกน QR Code ตามรหัสในทะเบียนถังดับเพลิง
</p>


            <div className="camera-box">
              <div
                id="qr-reader"
                className="qr-reader"
              />

              {!cameraActive && (
                <div className="camera-placeholder">
                  <Camera size={52} />

                  <span>
                    กล้องยังไม่เปิด
                  </span>
                </div>
              )}
            </div>

            {!cameraActive ? (
              <button
                className="primary-button"
                onClick={startCamera}
              >
                <Camera size={20} />
                เปิดกล้อง
              </button>
            ) : (
              <button
                className="secondary-button"
                onClick={stopCamera}
              >
                <X size={20} />
                ปิดกล้อง
              </button>
            )}

            <div className="separator">
              <span />
              หรือกรอกรหัส
              <span />
            </div>

            <form
              className="code-search"
              onSubmit={(event) => {
                event.preventDefault();

                findExtinguisher(qrFallback);
              }}
            >
              <input
                value={qrFallback}
                onChange={(event) =>
                  setQrFallback(event.target.value)
                }
                placeholder="เช่น FEG-1"
              />

              <button type="submit">
                ค้นหา
              </button>
            </form>

            <div className="help-box">
              <strong>
                กรณีกล้อง Scan QR ไม่ได้
              </strong>

              <p>
  สามารถกรอกรหัสถัง เช่น FEG-1
  เพื่อค้นหาจากทะเบียนออนไลน์ได้
</p>
            </div>
          </section>
        )}

       {page === "list" && (
  <>
    <div className="registry-heading">
      <div>
        <h1>
          ทะเบียนถังดับเพลิง
        </h1>

        <p>
          ทั้งหมด {items.length} จุด
          {" • "}
          แสดง {filteredItems.length} จุด
        </p>
      </div>

      <button
        className="registry-add-button"
        onClick={openAddMaster}
      >
        + เพิ่มถังดับเพลิง
      </button>
    </div>


    <div className="registry-toolbar">
      <div className="registry-filters">
        {[
          "PASS",
          "PENDING",
          "NG",
        ].map((status) => (
          <button
            key={status}
            type="button"
            className={
              registryFilter === status
                ? `registry-filter registry-filter-${status.toLowerCase()} active`
                : `registry-filter registry-filter-${status.toLowerCase()}`
            }
            onClick={() =>
              setRegistryFilter(
                registryFilter === status
                  ? "ALL"
                  : status
              )
            }
          >
            {status}
          </button>
        ))}
      </div>


      <div className="search-box registry-search">
        <Search size={21} />

        <input
          value={search}
          onChange={(event) =>
            setSearch(
              event.target.value
            )
          }
          placeholder="ค้นหารหัส, Type, Size, Area, Location, KUMI, ผู้รับผิดชอบ"
        />

        {(search ||
          registryFilter !== "ALL") && (
          <button
            type="button"
            className="clear-registry-filter"
            onClick={() => {
              setSearch("");
              setRegistryFilter("ALL");
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
    </div>


    <div className="item-list registry-list">
      {filteredItems.length === 0 ? (
        <div className="empty-state">
          <Search size={42} />

          <strong>
            ไม่พบรายการ
          </strong>

          <span>
            กรุณาตรวจสอบคำค้นหา
            หรือเลือก Filter ใหม่
          </span>
        </div>
      ) : (
        filteredItems.map((item) => {
          const weeklyStatus =
            getWeeklyCheckStatus(
              item.code
            );

          return (
            <button
              type="button"
              className="registry-card"
              key={item.code}
              onClick={() =>
                openEditMaster(item)
              }
            >
              <div className="registry-fire-icon">
                <Flame size={22} />
              </div>

              <div className="registry-item-info">
                <strong>
                  {item.code}
                </strong>

                <span>
                  {item.type}
                  {item.size
                    ? ` • ${item.size}`
                    : ""}
                </span>

                <span>
                  <MapPin size={14} />
                  {item.area || "-"}
                  {" • "}
                  {item.location || "-"}
                </span>
                
                <span>
                  KUMI: {" "}
                  {item.kumi || "-"}
                </span>

                 <span>
                  ผู้รับผิดชอบ:{" "}
                  {item.responsible || "-"}
                 </span>
              </div>

              <StatusBadge
                status={weeklyStatus}
              />
            </button>
          );
        })
      )}
    </div>
  </>
)}

        {page === "expiry" && (
  <section className="inspection-page">

    <button
      className="back-button"
      onClick={() =>
        setPage("home")
      }
    >
      ← กลับ Dashboard
    </button>

    <div className="page-heading">
      <div>
        <h1>
          Expiry Monitoring
        </h1>

        <p>
          ถังใกล้หมดอายุ
          และ Replacement Workflow
        </p>
      </div>
    </div>


    <div className="expiry-filter">
      {[
        "ALL",
        "EXPIRING",
        "EXPIRED",
        "IN PROGRESS",
        "COMPLETED",
      ].map((filter) => (
        <button
          key={filter}
          className={
            expiryFilter === filter
              ? "expiry-filter-active"
              : ""
          }
          onClick={() =>
            setExpiryFilter(filter)
          }
        >
          {filter}
        </button>
      ))}
    </div>


    <div className="expiry-list">
      {filteredExpiryItems.length ===
      0 ? (
        <div className="empty-state">
          <CheckCircle2 size={42} />

          <strong>
            ไม่มีรายการ
          </strong>

          <span>
            ไม่พบถังตามตัวกรองนี้
          </span>
        </div>
      ) : (
        filteredExpiryItems.map(
          (item) => {
            const info =
              getExpiryInfo(
                item.expiryDate
              );

            return (
              <div
                className="expiry-card"
                key={item.code}
              >
                <div className="expiry-card-header">
                  <div>
                    <strong>
                      {item.code}
                    </strong>

                    <span>
                      {item.type}
                    </span>
                  </div>

                  <StatusBadge
                    status={
                      item.lastResult
                    }
                  />
                </div>


                <div className="expiry-detail">
                  <span>
                    Location
                  </span>

                  <strong>
                    {item.location ||
                      "-"}
                  </strong>
                </div>


                <div className="expiry-detail">
                  <span>
                    Expiry Date
                  </span>

                  <strong>
                    {item.expiryDate
                      ? new Date(
                          item.expiryDate
                        ).toLocaleDateString(
                          "en-GB"
                        )
                      : "-"}
                  </strong>
                </div>


                <div className="expiry-detail">
                  <span>
                    Remaining
                  </span>

                  <strong
                    className={
                      info.status ===
                      "EXPIRED"
                        ? "red-text"
                        : "yellow-text"
                    }
                  >
                    {info.status ===
                    "EXPIRED"
                      ? `Expired ${Math.abs(
                          info.days
                        )} days`
                      : `${info.days} days`}
                  </strong>
                </div>


                <div className="expiry-detail">
                  <span>
                    Replacement
                  </span>

                  <strong>
                    {item.replacementStatus ||
                      "NONE"}
                  </strong>
                </div>


                <label className="expiry-action-label">
                  Update Status
                </label>

                <select
                  className="expiry-status-select"
                  value={
                    item.replacementStatus ||
                    "NONE"
                  }
                  disabled={saving}
                  onChange={(event) =>
                    handleReplacementStatusChange(
                      item,
                      event.target.value
                    )
                  }
                >
                  <option value="NONE">
                    NONE
                  </option>

                  <option value="Request Replacement">
                    Request Replacement
                  </option>

                  <option value="Procurement">
                    Procurement
                  </option>

                  <option value="Replacement">
                    Replacement
                  </option>

                  <option value="Completed Replacement">
                    Completed Replacement
                  </option>
                  
                  <option value="No Replacement">
                     No Replacement
                  </option>
                  
                </select>
                
              </div>
            );
          }
        )
      )}
    </div>
  </section>
)}

{page === "replacementComplete" &&
  replacementItem && (
  <section className="inspection-page">
    <button
      className="back-button"
    onClick={() => {
  setReplacementItem(
    null
  );

  setPage(
    "expiry"
  );
}}
      disabled={saving}
    >
      ← กลับ Expiry Monitoring
    </button>

    <div className="page-heading">
      <div>
        <h1>
          Completed Replacement
        </h1>

        <p>
          รหัสอ้างอิงเดิม:{" "}
          {replacementItem.code}
        </p>
      </div>
    </div>

    <div className="help-box">
  เมื่อบันทึกสำเร็จ
  ระบบจะใช้ Code และ QR Code เดิม
  พร้อมอัปเดตข้อมูลเป็นถังใหม่
  โดย Status ยังคงเป็น ACTIVE
  และ Last Result จะเปลี่ยนเป็น PENDING
</div>

    <section className="form-card">
  <label>
    รหัสอ้างอิงเดิม
  </label>

  <input
    value={replacementForm.code}
    disabled
  />

  <p className="field-help">
    ระบบจะใช้ Code และ QR Code เดิม
    สำหรับถังใหม่ที่นำมาทดแทน
  </p>
</section>

    <section className="form-card">
      <label>
        Type *
      </label>

      <select
        value={
          replacementForm.type
        }
        onChange={(event) =>
          updateReplacementField(
            "type",
            event.target.value
          )
        }
      >
        <option value="Dry Chemical">
          Dry Chemical
        </option>

        <option value="CO2">
          CO2
        </option>

        <option value="SC-AFFF+">
          SC-AFFF+
        </option>

        <option value="F-500">
          F-500
        </option>
      </select>
    </section>

    <section className="form-card">
      <label>
        Size *
      </label>

      <input
        value={
          replacementForm.size
        }
        onChange={(event) =>
          updateReplacementField(
            "size",
            event.target.value
          )
        }
        placeholder="เช่น 15 LB"
      />
    </section>

    <section className="form-card">
  <label>
    Area *
  </label>

  <input
    value={replacementForm.area}
    onChange={(event) =>
      updateReplacementField(
        "area",
        event.target.value
      )
    }
    placeholder="เช่น FLP Sorting"
  />
</section>

    <section className="form-card">
  <label>
    จุดติดตั้ง *
  </label>

  <input
    value={replacementForm.location}
    onChange={(event) =>
      updateReplacementField(
        "location",
        event.target.value
      )
    }
    placeholder="เช่น เสา E5"
  />
</section>

    <section className="form-card">
  <label>
    KUMI *
  </label>

  <input
    value={replacementForm.kumi}
    onChange={(event) =>
      updateReplacementField(
        "kumi",
        event.target.value
      )
    }
    placeholder="เช่น Packing FLP"
  />
</section>

    <section className="form-card">
  <label>
    ผู้รับผิดชอบ *
  </label>

  <input
    value={replacementForm.responsible}
    onChange={(event) =>
      updateReplacementField(
        "responsible",
        event.target.value
      )
    }
    placeholder="ชื่อผู้รับผิดชอบ"
  />
</section>
    
    <section className="form-card">
      <label>
        Manufacture Date *
      </label>

      <input
        type="date"
        value={
          replacementForm
            .manufactureDate
        }
        onChange={(event) =>
          updateReplacementField(
            "manufactureDate",
            event.target.value
          )
        }
      />
    </section>

    <section className="form-card">
      <label>
        Expiry Date *
      </label>

      <input
        type="date"
        value={
          replacementForm.expiryDate
        }
        onChange={(event) =>
          updateReplacementField(
            "expiryDate",
            event.target.value
          )
        }
      />

      {replacementForm.expiryDate && (
        <p className="field-help">
          {(() => {
            const info =
              getExpiryInfo(
                replacementForm
                  .expiryDate
              );

            if (
              info.status ===
              "EXPIRED"
            ) {
              return "วันหมดอายุไม่ถูกต้อง";
            }

            return `เหลือ ${info.days} วัน ก่อนหมดอายุ`;
          })()}
        </p>
      )}
    </section>
    
    
    <div className="master-form-actions">
      <button
        className="secondary-button"
        onClick={() =>
          setPage("expiry")
        }
        disabled={saving}
      >
        ยกเลิก
      </button>

      <button
        className="primary-button"
        onClick={
          completeReplacement
        }
        disabled={saving}
      >
        {saving
          ? "กำลังบันทึก..."
          : "ยืนยัน Replacement"}
      </button>
    </div>
  </section>
)}
        
{page === "masterForm" && (
  <section className="inspection-page">
    <button
      className="back-button"
      onClick={() =>
        setPage("list")
      }
    >
      ← กลับทะเบียน
    </button>

    <div className="page-heading">
      <div>
        <h1>
          {masterMode === "add"
            ? "เพิ่มถังดับเพลิง"
            : "แก้ไขข้อมูลถังดับเพลิง"}
        </h1>

        <p>
          {masterMode === "add"
            ? "สร้างรายการ Master ใหม่"
            : `แก้ไข Master ${masterForm.code}`}
        </p>
      </div>
    </div>

    <section className="form-card">
      <label>
        รหัสถังดับเพลิง *
      </label>

      <input
        value={masterForm.code}
        onChange={(event) =>
          updateMasterField(
            "code",
            event.target.value
              .trimStart()
              .toUpperCase()
          )
        }
        placeholder="เช่น FEG-1"
        disabled={
          masterMode === "edit"
        }
      />

      {masterMode === "edit" && (
        <p className="field-help">
          ไม่สามารถเปลี่ยน Code
          หลังสร้าง Master แล้ว
        </p>
      )}
    </section>

    <section className="form-card">
      <label>
        ประเภทถัง *
      </label>

      <select
        value={masterForm.type}
        onChange={(event) =>
          updateMasterField(
            "type",
            event.target.value
          )
        }
      >
        <option value="Dry Chemical">
          Dry Chemical
        </option>

        <option value="CO2">
          CO2
        </option>

        <option value="SC-AFFF+">
          SC-AFFF+
        </option>

        <option value="F-500">
          F-500
        </option>
      </select>
    </section>

    <section className="form-card">
      <label>
        ขนาด
      </label>

      <input
        value={masterForm.size}
        onChange={(event) =>
          updateMasterField(
            "size",
            event.target.value
          )
        }
        placeholder="เช่น 15 LB, 10 kg"
      />
    </section>

      <section className="form-card">
       <label>
         Area *
       </label>

       <input
          value={
            masterForm.area
          }
         onChange={(event) =>
           updateMasterField(
              "area",
           event.target.value
          )
         }
    placeholder="เช่น FLP Sorting"
  />
</section>

    
    <section className="form-card">
      <label>
        ตำแหน่งติดตั้ง *
      </label>

      <input
        value={masterForm.location}
        onChange={(event) =>
          updateMasterField(
            "location",
            event.target.value
          )
        }
        placeholder="เช่น เสา C5, เสา Sorting FLP"
      />
    </section>

       <section className="form-card">
         <label>
           KUMI *
         </label>

       <input
         value={masterForm.kumi}
    onChange={(event) =>
      updateMasterField(
        "kumi",
        event.target.value
      )
    }
    placeholder="เช่น Packing FLP"
  />
</section>

    <section className="form-card">
  <label>
    ผู้รับผิดชอบ *
  </label>

  <input
    value={masterForm.responsible}
    onChange={(event) =>
      updateMasterField(
        "responsible",
        event.target.value
      )
    }
    placeholder="ชื่อผู้รับผิดชอบ"
  />
</section>

    
    <section className="form-card">
      <label>
        วันที่ผลิต
      </label>

      <input
        type="date"
        value={
          masterForm.manufactureDate
        }
        onChange={(event) =>
          updateMasterField(
            "manufactureDate",
            event.target.value
          )
        }
      />
    </section>

    <section className="form-card">
      <label>
        วันหมดอายุ *
      </label>

      <input
        type="date"
        value={masterForm.expiryDate}
        onChange={(event) =>
          updateMasterField(
            "expiryDate",
            event.target.value
          )
        }
      />

      {masterForm.expiryDate && (
        <p className="field-help">
          {(() => {
            const info =
              getExpiryInfo(
                masterForm.expiryDate
              );

            if (
              info.status ===
              "EXPIRED"
            ) {
              return `หมดอายุแล้ว ${Math.abs(
                info.days
              )} วัน`;
            }

            if (
              info.status ===
              "EXPIRING"
            ) {
              return `เหลือ ${info.days} วัน ก่อนหมดอายุ`;
            }

            return `เหลือ ${info.days} วัน ก่อนหมดอายุ`;
          })()}
        </p>
      )}
    </section>

    <section className="form-card">
      <label>
        สถานะการใช้งาน
      </label>

      <select
        value={masterForm.status}
        onChange={(event) =>
          updateMasterField(
            "status",
            event.target.value
          )
        }
      >
        <option value="ACTIVE">
          ACTIVE
        </option>

        <option value="INACTIVE">
          INACTIVE
        </option>
      </select>
    </section>

    <section className="form-card">
      <label>
        Replacement Status
      </label>

      <select
        value={
          masterForm.replacementStatus
        }
        onChange={(event) =>
          updateMasterField(
            "replacementStatus",
            event.target.value
          )
        }
      >
        <option value="NONE">
          NONE
        </option>

        <option value="Request Replacement">
          Request Replacement
        </option>

        <option value="Procurement">
          Procurement
        </option>

        <option value="Replacement">
          Replacement
        </option>

        <option value="No Replacement">
         No Replacement
        </option>
      </select>
    </section>

    <div className="master-form-actions">
      <button
        className="secondary-button"
        onClick={() =>
          setPage("list")
        }
      >
        ยกเลิก
      </button>

      <button
         className="primary-button"
         onClick={saveMaster}
         disabled={saving}
      >
         {saving
           ? "กำลังบันทึก..."
           : masterMode === "add"
           ? "เพิ่มถังดับเพลิง"
           : "บันทึกการแก้ไข"}
       </button>
    </div>
{masterMode === "edit" && (
  <div className="danger-zone">
    <div className="danger-zone-title">
      Master Management
    </div>

    <p>
      หากถังไม่ได้ใช้งานแล้ว ให้ Deactivate
      เพื่อรักษาประวัติการตรวจ
    </p>

    {masterForm.status ===
      "ACTIVE" && (
      <button
        className="deactivate-button"
        onClick={() =>
          deactivateMaster(
            masterForm
          )
        }
        disabled={saving}
      >
        Deactivate
      </button>
    )}

    <button
      className="delete-master-button"
      onClick={() =>
        deleteMaster(
          masterForm
        )
      }
      disabled={saving}
    >
      Delete Permanently
    </button>
  </div>
)}
  </section>
)}

  {page === "directQrResult" &&
  directQrItem && (
  <section className="direct-qr-page">

    {directQrItem.status ===
    "NOT_FOUND" ? (

      <div className="direct-qr-not-found">

        <TriangleAlert size={48} />

        <h1>
          ไม่พบข้อมูลถังดับเพลิง
        </h1>

        <p>
          รหัส {directQrItem.code}
          ไม่พบในทะเบียน
        </p>

        <button
          className="secondary-button"
          onClick={() =>
            setPage("home")
          }
        >
          กลับหน้าหลัก
        </button>

      </div>

    ) : (

      <>
        <div className="direct-qr-heading">

          <div>
            <span>
              FIRE EXTINGUISHER
            </span>

            <h1>
              {directQrItem.item.code}
            </h1>
          </div>

          <StatusBadge
            status={
              directQrItem.status
            }
          />

        </div>


        <div className="direct-qr-equipment">

          <div className="result-detail-row">
            <span>Type</span>

            <strong>
              {directQrItem.item.type ||
                "-"}
            </strong>
          </div>


          <div className="result-detail-row">
            <span>Size</span>

            <strong>
              {directQrItem.item.size ||
                "-"}
            </strong>
          </div>


          <div className="result-detail-row">
            <span>Area</span>

            <strong>
              {directQrItem.item.area ||
                "-"}
            </strong>
          </div>


          <div className="result-detail-row">
            <span>จุดติดตั้ง</span>

            <strong>
              {directQrItem.item.location ||
                "-"}
            </strong>
          </div>


          <div className="result-detail-row">
            <span>KUMI</span>

            <strong>
              {directQrItem.item.kumi ||
                "-"}
            </strong>
          </div>


          <div className="result-detail-row">
            <span>ผู้รับผิดชอบ</span>

            <strong>
              {directQrItem.item.responsible ||
                "-"}
            </strong>
          </div>

        </div>


        {directQrItem.status ===
        "PENDING" ? (

          <div className="direct-qr-pending">

            <div className="direct-status-message pending">

              <QrCode size={34} />

              <div>
                <strong>
                  ยังไม่ได้ตรวจในสัปดาห์นี้
                </strong>

                <span>
                  กรุณาดำเนินการตรวจตามรอบ
                </span>
              </div>

            </div>


            <button
              className="primary-button"
              onClick={() =>
                openInspection(
                  directQrItem.item
                )
              }
            >
              เริ่มตรวจ
            </button>

          </div>

        ) : (

          <div className="direct-qr-completed">

            <div
              className={
                directQrItem.status ===
                "PASS"
                  ? "direct-status-message pass"
                  : "direct-status-message ng"
              }
            >

              {directQrItem.status ===
              "PASS" ? (
                <CheckCircle2
                  size={34}
                />
              ) : (
                <TriangleAlert
                  size={34}
                />
              )}


              <div>

                <strong>
                  ตรวจแล้วในสัปดาห์นี้
                </strong>

                <span>
                  ผลล่าสุด:{" "}
                  {
                    directQrItem
                      .status
                  }
                </span>

              </div>

            </div>


            <div className="direct-qr-last-result">

              <div className="result-detail-row">
                <span>
                  ผู้ตรวจล่าสุด
                </span>

                <strong>
                  {directQrItem
                    .log?.inspector ||
                    "-"}
                </strong>
              </div>


              <div className="result-detail-row">
                <span>
                  วันที่และเวลา
                </span>

                <strong>
                  {directQrItem
                    .log?.inspectedAt
                    ? new Date(
                        directQrItem
                          .log
                          .inspectedAt
                      ).toLocaleString(
                        "th-TH"
                      )
                    : "-"}
                </strong>
              </div>


              {directQrItem
                .log?.note && (

                <div className="result-note">

                  <span>
                    หมายเหตุ
                  </span>

                  <p>
                    {
                      directQrItem
                        .log.note
                    }
                  </p>

                </div>

              )}

            </div>


            <button
              className="secondary-button"
              onClick={() => {
                setDuplicateInspection({
                  item:
                    directQrItem.item,

                  log:
                    directQrItem.log,
                });

                setPage(
                  "inspectionResult"
                );
              }}
            >
              ดูผลการตรวจ / ตรวจซ้ำ
            </button>

          </div>

        )}

      </>
    )}

  </section>
)}
        
        {page === "inspectionResult" &&
  duplicateInspection && (
  <section className="inspection-result-page">

    <button
      className="back-button"
      onClick={
        cancelRepeatInspection
      }
    >
      ← กลับหน้าสแกน
    </button>

    <div className="result-warning-card">
      <div className="result-warning-icon">
        <History size={32} />
      </div>

      <div>
        <h1>
          ถังนี้ตรวจแล้ว
        </h1>

        <p>
          มีผลการตรวจในสัปดาห์ปัจจุบันแล้ว
        </p>
      </div>
    </div>


    <div className="result-equipment-card">
      <div>
        <span>
          รหัสถังดับเพลิง
        </span>

        <strong>
          {
            duplicateInspection
              .item.code
          }
        </strong>
      </div>

      <StatusBadge
        status={
          duplicateInspection
            .log.result
        }
      />
    </div>


    <div className="result-detail-card">

      <div className="result-detail-row">
        <span>
          Type
        </span>

        <strong>
          {
            duplicateInspection
              .item.type
          }
        </strong>
      </div>

      <div className="result-detail-row">
        <span>
          Size
        </span>

        <strong>
          {
            duplicateInspection
              .item.size ||
            "-"
          }
        </strong>
      </div>

      <div className="result-detail-row">
  <span>Area</span>

  <strong>
    {duplicateInspection.item.area || "-"}
  </strong>
</div>

      
      <div className="result-detail-row">
        <span>
          Location
        </span>

        <strong>
          {
            duplicateInspection
              .item.location ||
            "-"
          }
        </strong>
      </div>

      <div className="result-detail-row">
  <span>KUMI</span>

  <strong>
    {duplicateInspection.item.kumi || "-"}
  </strong>
</div>

<div className="result-detail-row">
  <span>ผู้รับผิดชอบ</span>

  <strong>
    {duplicateInspection.item.responsible || "-"}
  </strong>
</div>
      
      <div className="result-detail-row">
        <span>
          ผู้ตรวจล่าสุด
        </span>

        <strong>
          {
            duplicateInspection
              .log.inspector ||
            "-"
          }
        </strong>
      </div>

      <div className="result-detail-row">
        <span>
          วันที่และเวลา
        </span>

        <strong>
          {new Date(
            duplicateInspection
              .log.inspectedAt
          ).toLocaleString(
            "th-TH"
          )}
        </strong>
      </div>

      {duplicateInspection
        .log.note && (
        <div className="result-note">
          <span>
            หมายเหตุ
          </span>

          <p>
            {
              duplicateInspection
                .log.note
            }
          </p>
        </div>
      )}

    </div>


    <div className="repeat-inspection-warning">
      หากยืนยันตรวจซ้ำ
      ระบบจะสร้างประวัติการตรวจใหม่
      และไม่ลบผลการตรวจครั้งก่อน
    </div>


    <div className="repeat-inspection-actions">

      <button
        className="secondary-button"
        onClick={
          cancelRepeatInspection
        }
      >
        ยกเลิก
      </button>

      <button
        className="primary-button"
        onClick={
          confirmRepeatInspection
        }
      >
        ยืนยันตรวจซ้ำ
      </button>

    </div>

  </section>
)}
        
        {page === "inspection" && selected && (
          <section className="inspection-page">
            <button
              className="back-button"
              onClick={() =>
                setPage("list")
              }
            >
              ← กลับ
            </button>

            <div className="equipment-header">
              <div>
                <div className="equipment-code">
                  {selected.code}
                </div>

                <div>
                  {selected.type} • {selected.size}
                </div>
              </div>

              <Flame size={40} />
            </div>

            <div className="location-line">
               <MapPin size={17} />

            <div>
                <strong>
                  {selected.area || "-"}
               </strong>

           <span>
               จุดติดตั้ง:{" "}
               {selected.location || "-"}
           </span>

           <span>
               KUMI:{" "}
               {selected.kumi || "-"}
           </span>

           <span>
               ผู้รับผิดชอบ:{" "}
               {selected.responsible || "-"}
           </span>
        </div>
       </div>

            <section className="form-card">
              <label>
                ชื่อผู้ตรวจ
              </label>

              <input
                value={inspector}
                onChange={(event) =>
                  setInspector(event.target.value)
                }
                placeholder="กรอกชื่อผู้ตรวจ"
              />
            </section>

            <h2 className="checklist-title">
              Inspection Checklist
            </h2>

            <div className="checklist">
              {getChecklistForType(selected.type).map(
                (question, index) => (
                  <div
                    className="check-card"
                    key={question}
                  >
                    <div className="question">
                      <span>
                        {index + 1}.
                      </span>

                      {question}
                    </div>

                    <div className="answer-buttons">
                      <button
                        className={
                          answers[index] === "PASS"
                            ? "answer pass selected"
                            : "answer pass"
                        }
                        onClick={() =>
                          updateAnswer(
                            index,
                            "PASS"
                          )
                        }
                      >
                        <CheckCircle2 size={18} />
                        PASS
                      </button>

                      <button
                        className={
                          answers[index] === "NG"
                            ? "answer ng selected"
                            : "answer ng"
                        }
                        onClick={() =>
                          updateAnswer(
                            index,
                            "NG"
                          )
                        }
                      >
                        <XCircle size={18} />
                        NG
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>

            <section className="form-card">
              <label>
                หมายเหตุ
              </label>

              <textarea
                value={note}
                onChange={(event) =>
                  setNote(event.target.value)
                }
                placeholder="รายละเอียดความผิดปกติ หรือหมายเหตุ"
              />
            </section>

           <button
               className="primary-button save-button"
               onClick={submitInspection}
               disabled={saving}
           >
               {saving
                  ? "กำลังบันทึก..."
                  : "บันทึกผลการตรวจ"}
           </button>
          </section>
        )}

        {page === "success" && (
          <section className="success-page">
            <div className="success-icon">
              <CheckCircle2 size={58} />
            </div>

            <h1>
              บันทึกผลเรียบร้อย
            </h1>

            <p>
              {selected?.code}
            </p>

            <button
              className="primary-button"
              onClick={() =>
                setPage("scan")
              }
            >
              <QrCode size={20} />
              สแกนจุดถัดไป
            </button>

            <button
              className="secondary-button"
              onClick={() =>
                setPage("home")
              }
            >
              กลับหน้าหลัก
            </button>
          </section>
        )}

        {page === "history" && (
  <>
    <div className="history-page-heading">

      <div>
        <h1>
          ประวัติการตรวจ
        </h1>

        <p>
          ประวัติการตรวจจากฐานข้อมูล
        </p>
      </div>


      <div className="history-date-filters">

        <label>
          <span>
            From
          </span>

          <input
            type="date"
            value={historyFrom}
            onChange={(event) =>
              setHistoryFrom(
                event.target.value
              )
            }
          />
        </label>


        <label>
          <span>
            To
          </span>

          <input
            type="date"
            value={historyTo}
            onChange={(event) =>
              setHistoryTo(
                event.target.value
              )
            }
          />
        </label>

      </div>

    </div>


    <div className="history-toolbar">

      <div className="history-result-filters">

        {[
          "ALL",
          "PASS",
          "NG",
        ].map((status) => (

          <button
            type="button"
            key={status}

            className={
              historyFilter ===
              status
                ? `history-filter history-filter-${status.toLowerCase()} active`
                : `history-filter history-filter-${status.toLowerCase()}`
            }

            onClick={() =>
              setHistoryFilter(
                status
              )
            }
          >
            {status}
          </button>

        ))}

      </div>


      <div className="search-box history-search">

        <Search size={21} />

        <input
          value={historySearch}

          onChange={(event) =>
            setHistorySearch(
              event.target.value
            )
          }

          placeholder="ค้นหารหัส, ผู้ตรวจ, หมายเหตุ"
        />


        {(historySearch ||
          historyFilter !==
            "ALL" ||
          historyFrom ||
          historyTo) && (

          <button
            type="button"
            className="clear-registry-filter"

            onClick={() => {
              setHistorySearch(
                ""
              );

              setHistoryFilter(
                "ALL"
              );

              setHistoryFrom(
                ""
              );

              setHistoryTo(
                ""
              );
            }}
          >
            <X size={18} />
          </button>

        )}

      </div>

    </div>

    <div className="history-export-row">

  <div className="history-export-info">
    แสดง {filteredHistory.length} รายการ
  </div>


  <div className="history-export-actions">

    <button
      type="button"
      className="history-download-button"
      onClick={
        downloadHistoryCsv
      }
      disabled={
        filteredHistory.length === 0
      }
    >
      <Download size={18} />

      Download CSV
    </button>


    {historyFrom &&
      historyTo && (

      <button
        type="button"
        className="history-clear-button"
        onClick={
          deleteHistoryByDateRange
        }
        disabled={
          saving ||
          historyDeleteCount === 0 ||
          isCurrentWeekInDeleteRange()
        }
      >
        <XCircle size={18} />

        Clear History
      </button>

    )}

  </div>

</div>

    {historyFrom &&
  historyTo && (

  <div
      className={
      isCurrentWeekInDeleteRange()
        ? "history-delete-preview blocked"
        : "history-delete-preview"
    }
  >

  {isCurrentWeekInDeleteRange()
    ? (
        <>
          ไม่อนุญาตให้ลบประวัติของสัปดาห์ปัจจุบัน
     </>
      )
      : (
       <>
          ช่วงวันที่นี้มี{" "}         <strong>
            {historyDeleteCount}
          </strong>{" "}
          รายการที่สามารถลบได้
        </>
      )}

  </div>
)}

    
    {filteredHistory.length ===
    0 ? (

      <div className="empty-state">

        <History size={42} />

        <strong>
          ไม่พบประวัติการตรวจ
        </strong>

        <span>
          กรุณาปรับตัวกรอง
          หรือช่วงวันที่
        </span>

      </div>

    ) : (

      <div className="history-list redesigned-history-list">

        {filteredHistory.map(
          (log) => (

          <button
            type="button"

            className="history-card history-clickable-card"

            key={
              log.inspectionId
            }

            onClick={() =>
              openHistoryDetail(
                log
              )
            }
          >

            <div
              className={
                log.result ===
                "PASS"
                  ? "history-status pass"
                  : "history-status ng"
              }
            >

              {log.result ===
              "PASS" ? (
                <CheckCircle2 />
              ) : (
                <TriangleAlert />
              )}

            </div>


            <div className="history-info">

              <div className="history-header">

                <strong>
                  {
                    log.extinguisherCode
                  }
                </strong>

                <StatusBadge
                  status={
                    log.result
                  }
                />

              </div>


              <div>
                ผู้ตรวจ:{" "}
                {
                  log.inspector ||
                  "-"
                }
              </div>


              <div>
                {new Date(
                  log.inspectedAt
                ).toLocaleString(
                  "th-TH"
                )}
              </div>


              {log.note && (
                <div className="history-note">
                  {log.note}
                </div>
              )}

            </div>

          </button>

        ))}

      </div>

    )}

  </>
)}

        {page === "historyDetail" &&
  selectedHistory && (
  <section className="inspection-page">

    <button
      className="back-button"

      onClick={() =>
        setPage("history")
      }
    >
      ← กลับประวัติ
    </button>


    <div className="readonly-banner">
      ข้อมูลผลการตรวจ
      แบบอ่านอย่างเดียว
    </div>


    <div className="equipment-header">

      <div>

        <div className="equipment-code">
          {
            selectedHistory
              .log
              .extinguisherCode
          }
        </div>

        <div>
          {
            selectedHistory
              .item?.type ||
            "-"
          }

          {" • "}

          {
            selectedHistory
              .item?.size ||
            "-"
          }
        </div>

      </div>


      <StatusBadge
        status={
          selectedHistory
            .log.result
        }
      />

    </div>


    <div className="location-line">
  <MapPin size={17} />

  <div>
    <strong>
      {selectedHistory.item?.area || "-"}
    </strong>

    <span>
      จุดติดตั้ง:{" "}
      {selectedHistory.item?.location || "-"}
    </span>

    <span>
      KUMI:{" "}
      {selectedHistory.item?.kumi || "-"}
    </span>

    <span>
      ผู้รับผิดชอบ:{" "}
      {selectedHistory.item?.responsible || "-"}
    </span>
  </div>
</div>


    <section className="form-card readonly-card">

      <div className="result-detail-row">
        <span>
          ผู้ตรวจ
        </span>

        <strong>
          {
            selectedHistory
              .log.inspector ||
            "-"
          }
        </strong>
      </div>


      <div className="result-detail-row">
        <span>
          วันและเวลา
        </span>

        <strong>
          {new Date(
            selectedHistory
              .log
              .inspectedAt
          ).toLocaleString(
            "th-TH"
          )}
        </strong>
      </div>


      <div className="result-detail-row">
        <span>
          ผลการตรวจ
        </span>

        <StatusBadge
          status={
            selectedHistory
              .log.result
          }
        />
      </div>

    </section>


    <h2 className="checklist-title">
      Inspection Checklist
    </h2>


    <div className="checklist readonly-checklist">

      {getChecklistForType(
        selectedHistory
          .item?.type
      ).map(
        (
          question,
          index
        ) => {

          const answer =
            selectedHistory
              .log
              .checklist?.[
                index
              ] ||
            "-";

          return (
            <div
              className="check-card"
              key={question}
            >

              <div className="question">

                <span>
                  {index + 1}.
                </span>

                {question}

              </div>


              <div
                className={
                  answer === "PASS"
                    ? "readonly-answer pass"
                    : answer === "NG"
                    ? "readonly-answer ng"
                    : "readonly-answer"
                }
              >
                {answer}
              </div>

            </div>
          );
        }
      )}

    </div>


    {selectedHistory
      .log.note && (

      <section className="form-card">

        <label>
          หมายเหตุ
        </label>

        <div className="readonly-note">
          {
            selectedHistory
              .log.note
          }
        </div>

      </section>

    )}

  </section>
)}

        
      </main>

      {![
          "inspection",
          "inspectionResult",
          "directQrLoading",
          "directQrResult",
          "historyDetail",
          "success",
          "replacementComplete",
          "masterForm",
       ].includes(page) && (
        <nav className="bottom-nav">
          <button
            className={
              page === "home"
                ? "nav-active"
                : ""
            }
            onClick={() =>
              goToPage("home")
            }
          >
            <Home size={21} />
            <span>หน้าหลัก</span>
          </button>

          <button
            className={
              page === "scan"
                ? "nav-active"
                : ""
            }
            onClick={() =>
              goToPage("scan")
            }
          >
            <QrCode size={21} />
            <span>สแกน</span>
          </button>

          <button
            className={
              page === "list"
                ? "nav-active"
                : ""
            }
            onClick={() =>
              goToPage("list")
            }
          >
            <Search size={21} />
            <span>ทะเบียน</span>
          </button>

          <button
            className={
              page === "history"
                ? "nav-active"
                : ""
            }
            onClick={() =>
              goToPage("history")
            }
          >
            <History size={21} />
            <span>ประวัติ</span>
          </button>
        </nav>
      )}
    </div>
  );
}
