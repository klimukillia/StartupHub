import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../components/Navbar";

function IdeaDetails() {

    const { id } = useParams();

    const navigate = useNavigate();

    const [idea, setIdea] = useState(null);

    useEffect(() => {

        fetchIdea();

    }, []);

    const fetchIdea = async () => {

        try {

            const response =
                await axios.get(
                    `http://localhost:5000/ideas/${id}`
                );

            setIdea(response.data);

        } catch (error) {

            console.log(error);

        }

    };

    const deleteIdea = async () => {

        const confirmDelete =
            window.confirm(
                "Delete this idea?"
            );

        if (!confirmDelete) {
            return;
        }

        try {

            await axios.delete(
                `http://localhost:5000/ideas/${id}`
            );

            alert("Idea deleted");

            navigate("/ideas");

        } catch (error) {

            console.log(error);

        }

    };

    if (!idea) {

        return <h1>Loading...</h1>;

    }

    return (

        <>

            <Navbar />

            <div
                style={{
                    background: "#0F172A",
                    minHeight: "100vh",
                    color: "white",
                    padding: "40px"
                }}
            >

                <div
                    style={{
                        maxWidth: "900px",
                        margin: "0 auto",
                        background: "#1E293B",
                        padding: "30px",
                        borderRadius: "20px"
                    }}
                >

                    <h1>
                        {idea.title}
                    </h1>

                    <p
                        style={{
                            marginTop: "20px",
                            fontSize: "18px",
                            lineHeight: "1.8"
                        }}
                    >
                        {idea.description}
                    </p>

                    <hr
                        style={{
                            marginTop: "30px",
                            marginBottom: "30px"
                        }}
                    />

                    <p>
                        <strong>Author:</strong>{" "}
                        {idea.author || "Unknown"}
                    </p>

                    <p>
                        <strong>Created:</strong>{" "}
                        {
                            idea.createdAt
                                ? new Date(
                                      idea.createdAt
                                  ).toLocaleString()
                                : "No date"
                        }
                    </p>

                    <div
                        style={{
                            marginTop: "30px",
                            display: "flex",
                            gap: "15px"
                        }}
                    >

                        <button
                            onClick={() =>
                                navigate("/ideas")
                            }
                            style={{
                                background: "#8B5CF6",
                                color: "white",
                                border: "none",
                                padding: "12px 18px",
                                borderRadius: "10px",
                                cursor: "pointer"
                            }}
                        >
                            Back
                        </button>

                        <button
                            onClick={() =>
                                navigate(
                                    `/edit-idea/${id}`
                                )
                            }
                            style={{
                                background: "#10B981",
                                color: "white",
                                border: "none",
                                padding: "12px 18px",
                                borderRadius: "10px",
                                cursor: "pointer"
                            }}
                        >
                            Edit
                        </button>

                        <button
                            onClick={deleteIdea}
                            style={{
                                background: "#EF4444",
                                color: "white",
                                border: "none",
                                padding: "12px 18px",
                                borderRadius: "10px",
                                cursor: "pointer"
                            }}
                        >
                            Delete
                        </button>

                    </div>

                </div>

            </div>

        </>

    );

}

export default IdeaDetails;