import 'dotenv/config';
import { validateEnvironment } from './config/environment';
import { createDataSource } from './create-data-source';

export default createDataSource(validateEnvironment(process.env));
