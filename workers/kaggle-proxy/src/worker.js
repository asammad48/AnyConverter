/** The deployed Worker: the relay, with the topic job built in as text. */
import topicScript from '../../../scripts/toon-kaggle.py';
import templates from '../../../assets/js/creative-studio/toon/templates.json';
import { handleRequest } from './index.js';

export default {
  fetch: (request, env) => handleRequest(request, { ...env, TOPIC_SCRIPT: topicScript, TOPIC_TEMPLATES: templates })
};
