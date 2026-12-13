// src/App.jsx
import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./Pages/Login";
import Dashboard from "./Pages/Dashboard";
import PokerDashboard from "./Pages/PokerDashboard";
import StoppedDashboard from "./Pages/StoppedDashboard";
import Conversation from "./Pages/Conversation";
import WaitingRoom from "./Pages/WaitingRoom";
import ChatInterface from "./Pages/ChatInterface";
import ManualOutreach from "./Pages/ManualOutreach"; // ✅ ADD THIS
import ProfileStudio from "./Pages/ProfileStudio";
import { apiFetch, API_BASE } from "./lib/api";
import { useOperatorHeartbeat } from "./lib/presence";

// Wrapper component to route to correct dashboard based on operator type
function DashboardRouter() {
  const [operatorType, setOperatorType] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkOperatorType = async () => {
      try {
        const operatorData = localStorage.getItem("operator");
        if (!operatorData) {
          setLoading(false);
          return;
        }

        // Ask the API who we are (verified from the session token)
        const res = await apiFetch(`${API_BASE}/operator/me`);
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          console.error("Error fetching operator type:", data.error);
          setOperatorType("regular");
        } else {
          setOperatorType(data?.operator_type || "regular");
        }
      } catch (err) {
        console.error("Dashboard router error:", err);
        setOperatorType("regular");
      } finally {
        setLoading(false);
      }
    };

    checkOperatorType();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Route to appropriate dashboard based on operator_type
  if (operatorType === "poke") {
    return <PokerDashboard />;
  }

  // Outreach operators get their own dashboard (or redirect to manual outreach)
  if (operatorType === "outreach") {
    return <ManualOutreach />;
  }

  // Profile creators build fictional profiles in the studio
  if (operatorType === "creator") {
    return <ProfileStudio verifiedCreator />;
  }

  // if (operatorType === "stopped") {
  //   return <StoppedDashboard />;
  // }

  // Default: regular operator
  return <Dashboard />;
}

export default function App() {
  // Tell the API this operator is online (every page, every type)
  useOperatorHeartbeat();

  // Generate persistent device ID
  if (!localStorage.getItem("operator_device_id")) {
    localStorage.setItem("operator_device_id", crypto.randomUUID());
  }

  console.log(
    "Operator Device ID:",
    localStorage.getItem("operator_device_id"),
  );

  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        {/* Redirect root to login */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Login page */}
        <Route path="/login" element={<Login />} />

        {/* Dashboard - automatically routes to correct dashboard based on operator type */}
        <Route path="/dashboard" element={<DashboardRouter />} />

        {/* ✅ Manual Outreach - Direct access (for outreach operators) */}
        <Route path="/manual-outreach" element={<ManualOutreach />} />

        {/* Profile Studio (creator operators) */}
        <Route path="/studio" element={<ProfileStudio />} />

        {/* Waiting Room and Chat */}
        <Route path="/waiting-room" element={<WaitingRoom />} />
        <Route path="/chat" element={<ChatInterface />} />

        {/* Conversation route (commented but available) */}
        {/* <Route path="/conversation/:id" element={<Conversation />} /> */}
      </Routes>
    </BrowserRouter>
  );
}

// import React, { useState, useEffect } from "react";
// import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
// import Login from "./Pages/Login";
// import Dashboard from "./Pages/Dashboard";
// import PokerDashboard from "./Pages/PokerDashboard";
// import StoppedDashboard from "./Pages/StoppedDashboard";
// import Conversation from "./Pages/Conversation";
// import WaitingRoom from "./Pages/WaitingRoom";
// import ChatInterface from "./Pages/ChatInterface";
// import { supabase } from "./lib/supabaseClient";

// // Wrapper component to route to correct dashboard based on operator type
// function DashboardRouter() {
//   const [operatorType, setOperatorType] = useState(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     const checkOperatorType = async () => {
//       try {
//         const operatorData = localStorage.getItem("operator");
//         if (!operatorData) {
//           setLoading(false);
//           return;
//         }

//         const operator = JSON.parse(operatorData);

//         const { data, error } = await supabase
//           .from("operator_accounts")
//           .select("operator_type")
//           .eq("id", operator.id)
//           .single();

//         if (error) {
//           console.error("Error fetching operator type:", error);
//           setOperatorType("regular");
//         } else {
//           setOperatorType(data?.operator_type || "regular");
//         }
//       } catch (err) {
//         console.error("Dashboard router error:", err);
//         setOperatorType("regular");
//       } finally {
//         setLoading(false);
//       }
//     };

//     checkOperatorType();
//   }, []);

//   if (loading) {
//     return (
//       <div className="min-h-screen flex items-center justify-center">
//         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
//       </div>
//     );
//   }

//   // Route to appropriate dashboard based on operator_type
//   if (operatorType === "poke") {
//     return <PokerDashboard />;
//   }

//   // if (operatorType === "stopped") {
//   //   return <StoppedDashboard />;
//   // }

//   // Default: regular operator
//   return <Dashboard />;
// }

// export default function App() {
//   // Generate persistent device ID
//   if (!localStorage.getItem("operator_device_id")) {
//     localStorage.setItem("operator_device_id", crypto.randomUUID());
//   }

//   console.log(
//     "Operator Device ID:",
//     localStorage.getItem("operator_device_id"),
//   );

//   return (
//     <BrowserRouter
//       future={{
//         v7_startTransition: true,
//         v7_relativeSplatPath: true,
//       }}
//     >
//       <Routes>
//         {/* Redirect root to login */}
//         <Route path="/" element={<Navigate to="/login" replace />} />

//         {/* Login page */}
//         <Route path="/login" element={<Login />} />

//         {/* Dashboard - automatically routes to correct dashboard based on operator type */}
//         <Route path="/dashboard" element={<DashboardRouter />} />

//         {/* Waiting Room and Chat */}
//         <Route path="/waiting-room" element={<WaitingRoom />} />
//         <Route path="/chat" element={<ChatInterface />} />

//         {/* Conversation route (commented but available) */}
//         {/* <Route path="/conversation/:id" element={<Conversation />} /> */}
//       </Routes>
//     </BrowserRouter>
//   );
// }
