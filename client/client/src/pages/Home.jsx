import Navbar from "../components/Navbar";

function Home() {

    const userEmail = localStorage.getItem("userEmail");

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

                <h1>
                    StartupHub 🚀
                </h1>

                <h2>
                    Welcome:
                </h2>

                <p>
                    {userEmail}
                </p>

                <button
                    onClick={() => {
                        window.location.href = "/create-idea";
                    }}
                    style={{
                        background: "#8B5CF6",
                        color: "white",
                        padding: "12px 24px",
                        border: "none",
                        borderRadius: "10px",
                        cursor: "pointer",
                        marginTop: "20px",
                        fontSize: "16px"
                    }}
                >
                    Create Idea
                </button>

            </div>

        </>

    );

}

export default Home;