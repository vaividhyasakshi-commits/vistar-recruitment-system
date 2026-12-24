import { useEffect, useState } from "react";
import { subscribeCandidates } from "../services/candidateService";

export default function useCandidates(role) {
  const [state, setState] = useState({
    role: null,
    candidates: [],
    loading: true,
    error: ""
  });

  useEffect(() => {
    if (!role) return;

    setState({
      role,
      candidates: [],
      loading: true,
      error: ""
    });

    return subscribeCandidates(
      role,
      data => {
        setState({
          role,
          candidates: data,
          loading: false,
          error: ""
        });
      },
      err => {
        setState({
          role,
          candidates: [],
          loading: false,
          error: err.message
        });
      }
    );
  }, [role]);

  if (state.role !== role) {
    return {
      candidates: [],
      loading: true,
      error: ""
    };
  }

  return state;
}
