import { useState } from "react";
import Navbar from "../components/Navbar";
import axios from "axios";

function CreateIdea() {

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");

    const handleCreateIdea = async () => {

        console.log("BUTTON WORKS");

        try {

            const author =
                localStorage.getItem(
                    "userEmail"
                );

            console.log("Sending data:", {
                title,
                description,
                author
            });

            const response =
                await axios.post(
                    "http://localhost:5000/create-idea",
                    {
                        title,
                        description,
                        author
                    }
                );

            console.log("SUCCESS:");
            console.log(response);

            alert(response.data);

            setTitle("");
            setDescription("");

        } catch (error) {

            console.log("ERROR:");
            console.log(error);

            alert("ERROR");

        }

    };

    return (

        <>

            <Navbar />

            <div
                style={{
                    background: "#0F172A",
                    minHeight: "100vh",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center"
                }}
            >

                <div
                    style={{
                        background: "#1E293B",
                        padding: "40px",
                        borderRadius: "20px",
                        width: "500px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "15px"
                    }}
                >

                    <h1
                        style={{
                            color: "white"
                        }}
                    >
                        Create Startup Idea 🚀
                    </h1>

                    <input
                        type="text"
                        placeholder="Startup title"
                        value={title}
                        onChange={(e) =>
                            setTitle(e.target.value)
                        }
                        style={{
                            padding: "12px",
                            borderRadius: "10px",
                            border: "none"
                        }}
                    />

                    <textarea
                        placeholder="Startup description"
                        value={description}
                        onChange={(e) =>
                            setDescription(e.target.value)
                        }
                        style={{
                            padding: "12px",
                            borderRadius: "10px",
                            border: "none",
                            minHeight: "120px"
                        }}
                    />

                    <button
                        onClick={handleCreateIdea}
                        style={{
                            background: "#8B5CF6",
                            color: "white",
                            padding: "12px",
                            border: "none",
                            borderRadius: "10px",
                            cursor: "pointer",
                            fontSize: "16px"
                        }}
                    >
                        Create Idea
                    </button>

                </div>

            </div>

        </>

    );

}

export default CreateIdea;