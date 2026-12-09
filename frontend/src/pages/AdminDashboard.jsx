import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  ShieldCheck,
  Users,
  Package,
  Truck,
  LayoutDashboard,
  UserCheck,
  ClipboardList,
  LogOut,
  MapPin,
  UserPlus,
  UserCog,
  History
} from "lucide-react";

import api from "../services/api";

function AdminDashboard() {
  const [riderApplications, setRiderApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [users, setUsers] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [parcels, setParcels] = useState([]);
  const [ activities, setActivities] = useState([]);
  const [selectedRiders, setSelectedRiders] = useState({});
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const [adminForm, setAdminForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: ""
  });

  const navigate = useNavigate();
  const currentUser = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const isOwner = currentUser?.role === "owner";
  

  const fetchDashboardData = async () => {
    try {
      const [
        applicationsResponse,
        usersResponse,
        parcelsResponse,
        activitiesResponse
      ] = await Promise.all([
        api.get("/admin/rider-applications"),
        api.get("/admin/users"),
        api.get("/admin/parcels"),
        api.get("/admin/activity-logs")
      ]);

      let adminsResponse = {data: {admins: []}};

      if (isOwner) {
        adminsResponse = await api.get("/admin/admins");
      }

      setRiderApplications(
        applicationsResponse.data.rider_applications
      );

      setUsers(usersResponse.data.users);
      setParcels(parcelsResponse.data.parcels);
      setActivities(activitiesResponse.data.activities);
      setAdmins(adminsResponse.data.admins);

      setError("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleRiderAction = async (riderId, action) => {
    try {
      await api.patch(
        `/admin/rider-applications/${riderId}/${action}`
      );

      await fetchDashboardData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update rider application."
      );
    }
  };

  const handleAssignParcel = async (parcelId) => {
    const riderId = selectedRiders[parcelId];

    if (!riderId) {
      alert("Please select a rider first.");
      return;
    }

    try {
      await api.patch(`/admin/parcels/${parcelId}/assign`, {
        rider_id: Number(riderId)
      });

      await fetchDashboardData();

      alert("Parcel assigned successfully!");
    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Failed to assign parcel."
      );
    }
  };

  const handleAdminInput = (event) => {
    const { name, value } = event.target;

    setAdminForm((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCreateAdmin = async (event) => {
    event.preventDefault();
    setCreatingAdmin(true);
    setError("");

    try {
      await api.post("/admin/admins", adminForm);

      setAdminForm({
        full_name: "",
        email: "",
        phone: "",
        password: ""
      });

      await fetchDashboardData();

      alert("Administrator account created successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to create administrator account."
      );
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleAccountStatus = async (userId, currentStatus) => {
    const action =
      currentStatus === "deactivated" ? "activate" : "deactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this account?`
    );

    if (!confirmed) return;

    try {
      setError("");

      await api.patch(
        `/admin/users/${userId}/${action}`
      );

      await fetchDashboardData();

      alert(`Account ${action}d successfully.`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        `Failed to ${action} account.`
      );
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const activeRiders = users.filter(
    (user) =>
      user.role === "rider" &&
      user.account_status === "active"
  ).length;

  const pendingParcels = parcels.filter(
    (parcel) => parcel.status === "pending"
  ).length;

  const deliveredParcels = parcels.filter(
    (parcel) => parcel.status === "delivered"
  ).length;

  return (
    <div className="admin-layout">

      <aside className="admin-sidebar">
        <Link to="/" className="logo">
          Swift<span>Track</span>
        </Link>

        <p className="admin-sidebar-label">MAIN MENU</p>

        <nav>
          <a href="#overview" className="admin-nav-link active">
            <LayoutDashboard size={19} />
            Overview
          </a>

          <a href="#applications" className="admin-nav-link">
            <UserCheck size={19} />
            Rider Applications
          </a>

          <a href="#users" className="admin-nav-link">
            <Users size={19} />
            Users
          </a>
        {isOwner && (
          <a href="#administrators" className="admin-nav-link">
            <UserCog size={19} />
            Administrators
          </a>
        )}  

          <a href="#parcels" className="admin-nav-link">
            <Package size={19} />
            Parcels
          </a>

          <a href="#parcels" className="admin-nav-link">
            <Package size={19} />
            Activity Logs
          </a>

        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-profile">
            <div className="admin-avatar">
              <ShieldCheck size={20} />
            </div>
            <div>
              <strong>Administrator</strong>
              <span>System Manager</span>
            </div>
          </div>

          <button
            className="admin-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="admin-main">

        <header className="admin-topbar">
          <div>
            <p className="admin-breadcrumb">Dashboard / Overview</p>
            <h1>Admin Dashboard</h1>
            <p>Welcome back. Here's what's happening with SwiftTrack.</p>
          </div>

          <div className="admin-topbar-icon">
            <ShieldCheck size={24} />
          </div>
        </header>

        <section className="admin-content" id="overview">

          {error && (
            <p className="form-error">{error}</p>
          )}

          {loading ? (
            <p>Loading dashboard data...</p>
          ) : (
            <>
              <div className="admin-stats-grid">

                <div className="admin-stat-card">
                  <div className="admin-stat-icon purple">
                    <Users size={23} />
                  </div>
                  <p>Total Users</p>
                  <h2>{users.length}</h2>
                  <span>Registered customer and rider accounts</span>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-icon blue">
                    <Truck size={23} />
                  </div>
                  <p>Active Riders</p>
                  <h2>{activeRiders}</h2>
                  <span>Approved riders</span>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-icon orange">
                    <Package size={23} />
                  </div>
                  <p>Total Parcels</p>
                  <h2>{parcels.length}</h2>
                  <span>All registered parcels</span>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-icon green">
                    <ClipboardList size={23} />
                  </div>
                  <p>Delivered Parcels</p>
                  <h2>{deliveredParcels}</h2>
                  <span>{pendingParcels} awaiting pickup</span>
                </div>

              </div>

              <section
                className="admin-section"
                id="applications"
              >
                <div className="admin-section-heading">
                  <div>
                    <h2>Rider Applications</h2>
                    <p>Review and manage new rider registrations.</p>
                  </div>

                  <span className="admin-count">
                    {riderApplications.length} Pending
                  </span>
                </div>

                {riderApplications.length === 0 ? (
                  <p className="admin-empty">
                    No pending rider applications.
                  </p>
                ) : (
                  riderApplications.map((rider) => (
                    <div className="admin-data-row" key={rider.id}>
                      <div className="admin-data-person">
                        <div className="admin-small-avatar">
                          {rider.full_name.charAt(0).toUpperCase()}
                        </div>

                        <div>
                          <strong>{rider.full_name}</strong>
                          <span>{rider.email}</span>
                          <span>{rider.phone}</span>
                        </div>
                      </div>

                      <div className="admin-rider-actions">
                        <button
                          onClick={() =>
                            handleRiderAction(rider.id, "approve")
                          }
                        >
                          Approve
                        </button>

                        <button
                          onClick={() =>
                            handleRiderAction(rider.id, "reject")
                          }
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>

              <section
                className="admin-section"
                id="users"
              >
                <div className="admin-section-heading">
                  <div>
                    <h2>Account Management</h2>
                    <p>Manage customer and rider accounts.</p>
                  </div>

                  <span className="admin-count">
                    {users.length} Accounts
                  </span>
                </div>

                {users.length === 0 ? (
                  <p className="admin-empty">
                    No registered users found.
                  </p>
                ) : (
                  <div className="admin-table-wrapper">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Phone</th>
                          <th>Role</th>
                          <th>Account Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {users.map((user) => (
                          <tr key={user.id}>
                            <td>{user.full_name}</td>
                            <td>{user.email}</td>
                            <td>{user.phone}</td>
                            <td>
                              <span className="admin-role">
                                {user.role}
                              </span>
                            </td>
                            <td>
                              <span className={`admin-status ${user.account_status}`}>
                                {user.account_status}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="admin-rider-actions"
                                onClick={() =>
                                  handleAccountStatus(
                                    user.id,
                                    user.account_status
                                  )
                                }
                              >
                                {user.account_status === "deactivated"
                                  ? "Activate"
                                  : "Deactivate"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
               
               {isOwner && (
                <section
                  className="admin-section admin-admins"
                  id="administrators"
                >
                  <div className="admin-section-heading">
                    <div>
                      <h2>Manage Administrators</h2>
                      <p>Create and manage administrator accounts.</p>
                    </div>

                    <span className="admin-count">
                      {admins.length} Administrators
                    </span>
                  </div>

                  <div className="admin-create-card">
                    <div className="admin-create-heading">
                      <div className="admin-create-icon">
                        <UserPlus size={21} />
                      </div>
                      <div>
                        <h3>Create Administrator</h3>
                        <p>Add a new member to your management team.</p>
                      </div>
                    </div>

                    <form onSubmit={handleCreateAdmin}>
                      <div className="admin-form-grid">
                        <div className="admin-field">
                          <label>Full Name</label>
                          <input
                            type="text"
                            name="full_name"
                            placeholder="Enter full name"
                            value={adminForm.full_name}
                            onChange={handleAdminInput}
                            required
                          />
                        </div>

                        <div className="admin-field">
                          <label>Email Address</label>
                          <input
                            type="email"
                            name="email"
                            placeholder="admin@example.com"
                            value={adminForm.email}
                            onChange={handleAdminInput}
                            required
                          />
                        </div>

                        <div className="admin-field">
                          <label>Phone Number</label>
                          <input
                            type="tel"
                            name="phone"
                            placeholder="+254712345678"
                            value={adminForm.phone}
                            onChange={handleAdminInput}
                            required
                          />
                        </div>

                        <div className="admin-field">
                          <label>Password</label>
                          <input
                            type="password"
                            name="password"
                            placeholder="Create a strong password"
                            value={adminForm.password}
                            onChange={handleAdminInput}
                            minLength={8}
                            required
                          />
                        </div>
                      </div>

                      <p className="admin-form-hint">
                        Use uppercase and lowercase letters, a number and
                        a special character. Enter the phone number in
                        international format.
                      </p>

                      <button
                        type="submit"
                        className="admin-create-button"
                        disabled={creatingAdmin}
                      >
                        <UserPlus size={17} />
                        {creatingAdmin ? "Creating..." : "Create Administrator"}
                      </button>
                    </form>
                  </div>

                  <div className="admin-existing-heading">
                    <h3>Existing Administrators</h3>
                    <span>{admins.length} accounts</span>
                  </div>

                  {admins.length === 0 ? (
                    <p className="admin-empty">
                      No administrator accounts found.
                    </p>
                  ) : (
                    <div className="admin-table-wrapper">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>

                        <tbody>
                          {admins.map((admin) => (
                            <tr key={admin.id}>
                              <td>{admin.full_name}</td>
                              <td>{admin.email}</td>
                              <td>{admin.phone}</td>
                              <td>
                                <span className={`admin-status ${admin.account_status}`}>
                                  {admin.account_status}
                                </span>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="admin-admin-action"
                                  onClick={() =>
                                    handleAccountStatus(
                                      admin.id,
                                      admin.account_status
                                    )
                                  }
                                >
                                  {admin.account_status === "deactivated"
                                    ? "Activate"
                                    : "Deactivate"}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              <section
                className="admin-section"
                id="parcels"
              >
                <div className="admin-section-heading">
                  <div>
                    <h2>Parcel Management</h2>
                    <p>Monitor shipments and assign available riders.</p>
                  </div>

                  <span className="admin-count">
                    {parcels.length} Parcels
                  </span>
                </div>

                {parcels.length === 0 ? (
                  <p className="admin-empty">
                    No parcels have been booked yet.
                  </p>
                ) : (
                  parcels.map((parcel) => (
                    <div className="admin-parcel-card" key={parcel.id}>

                      <div className="admin-parcel-heading">
                        <div>
                          <strong>{parcel.tracking_number}</strong>
                          <span>Parcel #{parcel.id}</span>
                        </div>

                        <span className={`admin-status ${parcel.status}`}>
                          {parcel.status.replace("_", " ")}
                        </span>
                      </div>

                      <div className="admin-parcel-details">
                        <div>
                          <span>Sender</span>
                          <strong>{parcel.sender_name}</strong>
                        </div>

                        <div>
                          <span>Receiver</span>
                          <strong>{parcel.receiver_name}</strong>
                        </div>

                        <div>
                          <span>Customer</span>
                          <strong>{parcel.customer_name}</strong>
                        </div>

                        <div>
                          <span>Delivery Fee</span>
                          <strong>KSh {parcel.delivery_fee}</strong>
                        </div>
                      </div>

                      <div className="admin-parcel-route">
                        <MapPin size={17} />
                        <div>
                          <span>Pickup</span>
                          <strong>{parcel.pickup_address}</strong>
                        </div>
                      </div>

                      <div className="admin-parcel-route">
                        <MapPin size={17} />
                        <div>
                          <span>Destination</span>
                          <strong>{parcel.delivery_address}</strong>
                        </div>
                      </div>

                      <div className="admin-parcel-footer">
                        <div>
                          <span>Assigned Rider</span>
                          <strong>{parcel.rider_name || "Not assigned"}</strong>
                        </div>

                        {parcel.status === "pending" && (
                          <div className="parcel-assignment">
                            <select
                              value={selectedRiders[parcel.id] || ""}
                              onChange={(event) =>
                                setSelectedRiders((prev) => ({
                                  ...prev,
                                  [parcel.id]: event.target.value
                                }))
                              }
                            >
                              <option value="">Select a rider</option>

                              {users
                                .filter(
                                  (user) =>
                                    user.role === "rider" &&
                                    user.account_status === "active"
                                )
                                .map((rider) => (
                                  <option
                                    key={rider.id}
                                    value={rider.id}
                                  >
                                    {rider.full_name}
                                  </option>
                                ))}
                            </select>

                            <button
                              onClick={() =>
                                handleAssignParcel(parcel.id)
                              }
                            >
                              Assign Rider
                            </button>
                          </div>
                        )}
                      </div>

                    </div>
                  ))
                )}
              </section>

              <section
                className="admin-section"
                id="activity-logs"
                >
                <div className="admin-section-heading">
                    <div>
                    <h2>Activity Logs</h2>
                    <p>Monitor administrative actions across SwiftTrack.</p>
                    </div>

                    <span className="admin-count">
                    {activities.length} Activities
                    </span>
                </div>

                {activities.length === 0 ? (
                    <p className="admin-empty">
                    No administrative activities recorded yet.
                    </p>
                ) : (
                    <div className="admin-table-wrapper">
                    <table className="admin-table">
                        <thead>
                        <tr>
                            <th>Administrator</th>
                            <th>Action</th>
                            <th>Description</th>
                            <th>Date and Time</th>
                        </tr>
                        </thead>

                        <tbody>
                        {activities.map((activity) => (
                            <tr key={activity.id}>
                            <td>{activity.admin_name}</td>
                            <td>
                                <span className="admin-role">
                                {activity.action.replaceAll("_", " ")}
                                </span>
                            </td>
                            <td>{activity.description}</td>
                            <td>
                                {new Date(activity.created_at).toLocaleString()}
                            </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                    </div>
                )}
                </section>

            </>
          )}

          <footer className="admin-footer">
            <span>SwiftTrack Administration</span>
            <span>Parcel Management System</span>
          </footer>

        </section>
      </main>
    </div>
  );
}

export default AdminDashboard;