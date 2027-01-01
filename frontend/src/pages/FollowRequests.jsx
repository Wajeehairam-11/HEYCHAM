import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, UserRound, Check, X, Loader2, Users } from "lucide-react";
import api from "../services/api";
import "./FollowRequests.css";

function FollowRequests() {
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");

  const fetchRequests = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/profile/requests");
      setRequests(response.data.requests || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load follow requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleRequest = async (userId, action) => {
    try {
      setProcessingId(userId);

      if (action === "accept") {
        await api.post(`/profile/requests/${userId}/accept`);
      } else {
        await api.post(`/profile/requests/${userId}/reject`);
      }

      setRequests((previous) =>
        previous.filter((request) => request._id !== userId)
      );
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong.");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="follow-requests-page">
      <header className="requests-header">
        <button className="requests-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={21} />
        </button>

        <div>
          <h1>Follow Requests</h1>
          <p>People who want to connect with you</p>
        </div>
      </header>

      <main className="requests-content">
        {loading ? (
          <div className="requests-state">
            <Loader2 className="requests-loader" size={30} />
            <p>Loading requests...</p>
          </div>
        ) : error ? (
          <div className="requests-state">
            <p>{error}</p>
            <button onClick={fetchRequests}>Try again</button>
          </div>
        ) : requests.length === 0 ? (
          <div className="requests-empty">
            <div className="requests-empty-icon">
              <Users size={34} />
            </div>
            <h2>No follow requests</h2>
            <p>When someone requests to follow your private account, you'll see them here.</p>
          </div>
        ) : (
          <>
            <div className="requests-count">
              {requests.length} {requests.length === 1 ? "Request" : "Requests"}
            </div>

            <div className="requests-list">
              {requests.map((request) => (
                <article className="request-card" key={request._id}>
                  <button
                    className="request-user"
                    onClick={() => navigate(`/user/${request.username}`)}
                  >
                    {request.avatar ? (
                      <img src={request.avatar} alt={request.username} />
                    ) : (
                      <div className="request-avatar-placeholder">
                        <UserRound size={23} />
                      </div>
                    )}

                    <div className="request-user-info">
                      <strong>{request.fullName || request.name || request.username}</strong>
                      <span>@{request.username}</span>
                      {request.bio && <small>{request.bio}</small>}
                    </div>
                  </button>

                  <div className="request-actions">
                    <button
                      className="request-accept"
                      disabled={processingId === request._id}
                      onClick={() => handleRequest(request._id, "accept")}
                      aria-label="Accept request"
                    >
                      {processingId === request._id ? (
                        <Loader2 size={17} className="requests-loader" />
                      ) : (
                        <Check size={18} />
                      )}
                      Accept
                    </button>

                    <button
                      className="request-reject"
                      disabled={processingId === request._id}
                      onClick={() => handleRequest(request._id, "reject")}
                      aria-label="Reject request"
                    >
                      <X size={18} />
                      Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default FollowRequests;