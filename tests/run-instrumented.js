import { productModel } from '../instrumented/models/product.js';
import { createApp } from '../instrumented/app.js';
import supertest from 'supertest';

import '../tests/product.model.test.js';
import './product.model.test.js';
import './products.api.test.js';