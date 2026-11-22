import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../components/Navbar";

function Ideas() {

    const [ideas, setIdeas] = useState([]);

    const navigate = useNavigate();

    useEffect(() => {

        fetchIdeas();

    }, []);

    const fetchIdeas = async () => {

        try {

            const response =
                await axios.get(
                    "http://localhost:5000/ideas"
                );

            setIdeas(response.data);

        } catch (error) {

            console.log(error);

        }

    };

    return (

        <>

            <Navbar />

            <div
                style={{
                    background: "#0F172A",
                    minHeight: "100vh",
                    padding: "40px",
                    color: "white"
                }}
            >

                <h1
                    style={{
                        marginBottom: "30px",
                        fontSize: "40px"
                    }}
                >
                    Startup Ideas 🚀
                </h1>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns:
                            "repeat(auto-fit, minmax(320px, 1fr))",
                        gap: "25px"
                    }}
                >

                    {ideas.map((idea) => (

                        <div
                            key={idea._id}
                            style={{
                                background: "#1E293B",
                                padding: "25px",
                                borderRadius: "25px",
                                boxShadow:
                                    "0px 0px 15px rgba(0,0,0,0.3)"
                            }}
                        >

                            <h2
                                style={{
                                    marginBottom: "15px"
                                }}
                            >
                                {idea.title}
                            </h2>

                            <p
                                style={{
                                    color: "#CBD5E1",
                                    lineHeight: "1.6"
                                }}
                            >
                                {idea.description}
                            </p>

                            <button
                                onClick={() =>
                                    navigate(
                                        `/idea/${idea._id}`
                                    )
                                }
                                style={{
                                    marginTop: "20px",
                                    background: "#8B5CF6",
                                    color: "white",
                                    border: "none",
                                    padding: "10px 15px",
                                    borderRadius: "10px",
                                    cursor: "pointer"
                                }}
                            >
                                Open
                            </button>

                        </div>

                    ))}

                </div>

            </div>

        </>

    );

}

export default Ideas;